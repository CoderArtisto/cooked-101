import os
import re
import uuid
import random
import logging
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Annotated, Any

import requests
from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from pydantic import BaseModel, Field, BeforeValidator, ConfigDict

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("memevote")

# ---------------------------------------------------------------- object storage
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "memevote"
storage_key: Optional[str] = None


def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    key = init_storage()
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ---------------------------------------------------------------- base models
PyObjectId = Annotated[str, BeforeValidator(lambda v: str(v))]


class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True, arbitrary_types_allowed=True)

    id: Optional[PyObjectId] = Field(default=None, alias="_id")

    def to_mongo(self) -> dict:
        d = self.model_dump(by_alias=True)
        if d.get("_id") is None:
            d.pop("_id", None)
        return d

    @classmethod
    def from_mongo(cls, doc: Optional[dict]):
        if not doc:
            return None
        return cls.model_validate(doc)


REACTIONS = ["W", "L", "LMAO", "SUS", "BRO", "NOWAY"]


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def empty_reactions() -> Dict[str, int]:
    return {r: 0 for r in REACTIONS}


class Meme(BaseDocument):
    meme_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    school_code: str
    author_user_id: str
    persona: str
    media_url: str
    media_type: str = "image"
    caption: str = ""
    tags: List[str] = Field(default_factory=list)
    mood: str = "chaotic"
    reactions: Dict[str, int] = Field(default_factory=empty_reactions)
    reaction_total: int = 0
    comment_count: int = 0
    report_count: int = 0
    hidden: bool = False
    created_at: datetime = Field(default_factory=now_utc)


class Comment(BaseDocument):
    comment_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    meme_id: str
    user_id: str
    persona: str
    text: str
    created_at: datetime = Field(default_factory=now_utc)


# ---------------------------------------------------------------- persona + moderation
ADJ = ["Chaos", "Sleepy", "Feral", "Cursed", "Turbo", "Silent", "Spicy", "Rogue", "Cosmic", "Salty",
       "Wobbly", "Hyper", "Gloomy", "Zesty", "Sneaky"]
NOUN = ["Toaster", "Pigeon", "Goblin", "Mango", "Samosa", "Raccoon", "Noodle", "Cactus", "Waffle",
        "Penguin", "Gremlin", "Potato", "Ninja", "Llama", "Bandit"]

BANNED = [
    "bitch", "bastard", "slut", "whore", "faggot", "retard", "nigger", "chutiya", "madarchod",
    "bhenchod", "behenchod", "randi", "gandu", "harami", "kill yourself", "kys",
]

MOOD_KEYWORDS = {
    "roasts": ["roast", "sir", "maam", "ma'am", "teacher", "exam", "exams", "fail", "cooked", "savage",
               "burn", "mid", "cringe", "homework", "physics", "maths", "math", "chem", "principal",
               "attendance", "marks", "detention", "hw", "test", "viva", "l"],
    "wholesome": ["wholesome", "love", "friend", "friends", "cute", "thanks", "birthday", "proud",
                  "best", "cozy", "kind", "sweet", "respect", "win", "goat", "wagmi", "vibes", "happy"],
    "chaotic": ["chaos", "chaotic", "wtf", "random", "cursed", "unhinged", "sus", "noway", "bruh",
                "insane", "mayhem", "glitch", "feral", "menace", "canteen", "monday"],
}


def make_persona(username: str, school_code: str) -> str:
    seed = abs(hash(f"{username.lower()}::{school_code.upper()}")) % (10 ** 8)
    rnd = random.Random(seed)
    return f"{rnd.choice(ADJ)}{rnd.choice(NOUN)} #{rnd.randint(1000, 9999)}"


def find_banned(text: str) -> Optional[str]:
    low = f" {re.sub(r'[^a-z0-9 ]', ' ', (text or '').lower())} "
    for word in BANNED:
        if f" {word} " in low or word in low.replace(" ", "") and len(word) > 6:
            return word
    return None


def classify_mood(caption: str, tags: List[str]) -> str:
    blob = " ".join([caption or ""] + [t.replace("-", " ") for t in (tags or [])]).lower()
    words = set(re.findall(r"[a-z']+", blob))
    scores = {m: len(words & set(k)) for m, k in MOOD_KEYWORDS.items()}
    best = max(scores, key=lambda m: scores[m])
    return best if scores[best] > 0 else "chaotic"


def clean_tag(tag: str) -> str:
    t = re.sub(r"[^a-zA-Z0-9 -]", "", tag or "").strip().lower()
    return re.sub(r"\s+", "-", t)[:20]


# ---------------------------------------------------------------- schemas
class JoinIn(BaseModel):
    username: str
    school_code: str


class MemeIn(BaseModel):
    school_code: str
    user_id: str
    media_url: str
    media_type: str = "image"
    caption: str = ""
    tags: List[str] = Field(default_factory=list)


class ReactIn(BaseModel):
    user_id: str
    reaction: str


class ReportIn(BaseModel):
    user_id: str
    reason: str = "other"


class CommentIn(BaseModel):
    user_id: str
    text: str


def serialize(meme: Meme, my: Optional[List[str]] = None) -> dict:
    return {
        "id": meme.meme_id,
        "school_code": meme.school_code,
        "persona": meme.persona,
        "author_user_id": meme.author_user_id,
        "media_url": meme.media_url,
        "media_type": meme.media_type,
        "caption": meme.caption,
        "tags": meme.tags,
        "mood": meme.mood,
        "reactions": meme.reactions,
        "reaction_total": meme.reaction_total,
        "comment_count": meme.comment_count,
        "created_at": meme.created_at.isoformat(),
        "my_reactions": my or [],
    }


# ---------------------------------------------------------------- routes
@api_router.get("/")
async def root():
    return {"message": "MemeVote API", "ok": True}


@api_router.post("/join")
async def join(body: JoinIn):
    username = (body.username or "").strip()
    school_code = (body.school_code or "").strip().upper()
    if len(username) < 2:
        raise HTTPException(400, "Username must be at least 2 characters")
    if len(school_code) < 3:
        raise HTTPException(400, "School code must be at least 3 characters")
    if find_banned(username):
        raise HTTPException(400, "That username breaks the community rules")

    existing = await db.users.find_one({"username_lc": username.lower(), "school_code": school_code})
    if existing:
        return {"user_id": existing["user_id"], "username": existing["username"],
                "school_code": school_code, "persona": existing["persona"]}

    user_id = str(uuid.uuid4())
    persona = make_persona(username, school_code)
    await db.users.insert_one({
        "user_id": user_id, "username": username, "username_lc": username.lower(),
        "school_code": school_code, "persona": persona, "created_at": now_utc(),
    })
    return {"user_id": user_id, "username": username, "school_code": school_code, "persona": persona}


@api_router.post("/upload")
async def upload(file: UploadFile = File(...), user_id: str = Form("anon")):
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(413, "File too large. Max 5MB.")
    ctype = file.content_type or "application/octet-stream"
    if not (ctype.startswith("image/") or ctype.startswith("video/")):
        raise HTTPException(400, "Only images and videos are allowed")
    ext = (file.filename or "f").rsplit(".", 1)[-1].lower()
    if len(ext) > 5 or "/" in ext:
        ext = "jpg" if ctype.startswith("image/") else "mp4"
    path = f"{APP_NAME}/uploads/{user_id}/{uuid.uuid4()}.{ext}"
    try:
        result = await run_in_threadpool(put_object, path, data, ctype)
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 500
        if code == 402:
            raise HTTPException(402, "Storage credits exhausted. Try again later.")
        logger.error(f"upload failed: {code}")
        raise HTTPException(502, "Upload failed. Please retry.")
    await db.files.insert_one({
        "storage_path": result["path"], "owner_id": user_id, "content_type": ctype,
        "size": len(data), "created_at": now_utc(),
    })
    return {"url": f"/api/files/{result['path']}",
            "media_type": "video" if ctype.startswith("video/") else "image"}


@api_router.get("/files/{path:path}")
async def serve_file(path: str):
    doc = await db.files.find_one({"storage_path": path})
    if not doc:
        raise HTTPException(404, "Not found")
    try:
        content, ctype = await run_in_threadpool(get_object, path)
    except Exception:
        raise HTTPException(404, "Not found")
    return Response(content=content, media_type=ctype,
                    headers={"Cache-Control": "public, max-age=31536000"})


@api_router.post("/memes")
async def create_meme(body: MemeIn):
    school_code = body.school_code.strip().upper()
    user = await db.users.find_one({"user_id": body.user_id})
    if not user:
        raise HTTPException(404, "Unknown user. Please rejoin.")
    caption = (body.caption or "").strip()[:200]
    tags = [t for t in [clean_tag(t) for t in (body.tags or [])] if t][:3]
    bad = find_banned(caption) or find_banned(" ".join(tags))
    if bad:
        raise HTTPException(400, "Blocked: keep it funny, not cruel. That wording breaks the rules.")
    if not body.media_url:
        raise HTTPException(400, "A meme needs an image or video")

    meme = Meme(
        school_code=school_code, author_user_id=body.user_id, persona=user["persona"],
        media_url=body.media_url, media_type=body.media_type, caption=caption, tags=tags,
        mood=classify_mood(caption, tags),
    )
    await db.memes.insert_one(meme.to_mongo())
    return serialize(meme)


@api_router.get("/memes")
async def list_memes(school_code: str, user_id: Optional[str] = None,
                     tag: Optional[str] = None, author_id: Optional[str] = None,
                     limit: int = Query(50, le=100)):
    q: Dict[str, Any] = {"school_code": school_code.strip().upper(), "hidden": False}
    if tag:
        q["tags"] = clean_tag(tag)
    if author_id:
        q["author_user_id"] = author_id
    docs = await db.memes.find(q).sort("created_at", -1).to_list(limit)
    memes = [Meme.from_mongo(d) for d in docs]
    mine: Dict[str, List[str]] = {}
    if user_id and memes:
        rdocs = await db.reactions.find(
            {"user_id": user_id, "meme_id": {"$in": [m.meme_id for m in memes]}}).to_list(1000)
        for r in rdocs:
            mine.setdefault(r["meme_id"], []).append(r["reaction"])
    return {"memes": [serialize(m, mine.get(m.meme_id, [])) for m in memes]}


@api_router.post("/memes/{meme_id}/react")
async def react(meme_id: str, body: ReactIn):
    if body.reaction not in REACTIONS:
        raise HTTPException(400, "Unknown reaction")
    doc = await db.memes.find_one({"meme_id": meme_id})
    if not doc:
        raise HTTPException(404, "Meme not found")
    existing = await db.reactions.find_one(
        {"meme_id": meme_id, "user_id": body.user_id, "reaction": body.reaction})
    delta = -1 if existing else 1
    if existing:
        await db.reactions.delete_one({"_id": existing["_id"]})
    else:
        await db.reactions.insert_one({"meme_id": meme_id, "user_id": body.user_id,
                                       "reaction": body.reaction, "created_at": now_utc()})
    await db.memes.update_one({"meme_id": meme_id},
                              {"$inc": {f"reactions.{body.reaction}": delta, "reaction_total": delta}})
    updated = Meme.from_mongo(await db.memes.find_one({"meme_id": meme_id}))
    rdocs = await db.reactions.find({"meme_id": meme_id, "user_id": body.user_id}).to_list(20)
    return {"reactions": updated.reactions, "reaction_total": updated.reaction_total,
            "my_reactions": [r["reaction"] for r in rdocs], "added": delta == 1}


@api_router.post("/memes/{meme_id}/report")
async def report(meme_id: str, body: ReportIn):
    doc = await db.memes.find_one({"meme_id": meme_id})
    if not doc:
        raise HTTPException(404, "Meme not found")
    await db.reports.insert_one({"report_id": str(uuid.uuid4()), "meme_id": meme_id,
                                 "user_id": body.user_id, "reason": body.reason,
                                 "created_at": now_utc()})
    count = await db.reports.count_documents({"meme_id": meme_id})
    await db.memes.update_one({"meme_id": meme_id},
                              {"$set": {"report_count": count, "hidden": count >= 3}})
    return {"ok": True, "report_count": count, "hidden": count >= 3}


@api_router.get("/memes/{meme_id}/comments")
async def get_comments(meme_id: str):
    docs = await db.comments.find({"meme_id": meme_id}).sort("created_at", 1).to_list(200)
    out = []
    for d in docs:
        c = Comment.from_mongo(d)
        out.append({"id": c.comment_id, "persona": c.persona, "text": c.text,
                    "user_id": c.user_id, "created_at": c.created_at.isoformat()})
    return {"comments": out}


@api_router.post("/memes/{meme_id}/comments")
async def add_comment(meme_id: str, body: CommentIn):
    meme = await db.memes.find_one({"meme_id": meme_id})
    if not meme:
        raise HTTPException(404, "Meme not found")
    user = await db.users.find_one({"user_id": body.user_id})
    if not user:
        raise HTTPException(404, "Unknown user. Please rejoin.")
    text = (body.text or "").strip()[:200]
    if not text:
        raise HTTPException(400, "Comment cannot be empty")
    if find_banned(text):
        raise HTTPException(400, "Blocked: keep it funny, not cruel.")
    c = Comment(meme_id=meme_id, user_id=body.user_id, persona=user["persona"], text=text)
    await db.comments.insert_one(c.to_mongo())
    await db.memes.update_one({"meme_id": meme_id}, {"$inc": {"comment_count": 1}})
    return {"id": c.comment_id, "persona": c.persona, "text": c.text,
            "user_id": c.user_id, "created_at": c.created_at.isoformat()}


MOOD_META = {
    "roasts": {"label": "Roasts", "emoji": "\U0001F525", "color": "#FF5CCF"},
    "wholesome": {"label": "Wholesome", "emoji": "\U0001F49A", "color": "#55D6BE"},
    "chaotic": {"label": "Chaotic", "emoji": "\U0001F32A\uFE0F", "color": "#A78BFA"},
}


@api_router.get("/pulse")
async def pulse(school_code: str):
    code = school_code.strip().upper()
    start_today = now_utc().replace(hour=0, minute=0, second=0, microsecond=0)
    week_ago = now_utc() - timedelta(days=7)

    today = await db.memes.find({"school_code": code, "hidden": False,
                                "created_at": {"$gte": start_today}}).to_list(500)
    window = "today"
    sample = today
    if len(sample) < 3:
        sample = await db.memes.find({"school_code": code, "hidden": False,
                                      "created_at": {"$gte": week_ago}}).to_list(500)
        window = "this week"

    counts = {m: 0 for m in MOOD_META}
    for d in sample:
        counts[d.get("mood", "chaotic")] = counts.get(d.get("mood", "chaotic"), 0) + 1
    total = sum(counts.values())
    moods = []
    for key, meta in MOOD_META.items():
        pct = round(counts[key] * 100 / total) if total else 0
        moods.append({"key": key, **meta, "count": counts[key], "percent": pct})
    if total:
        drift = 100 - sum(m["percent"] for m in moods)
        top = max(moods, key=lambda m: m["count"])
        top["percent"] = max(0, top["percent"] + drift)
    moods.sort(key=lambda m: -m["percent"])

    tag_counts: Dict[str, int] = {}
    week_docs = await db.memes.find({"school_code": code, "hidden": False,
                                     "created_at": {"$gte": week_ago}}).to_list(1000)
    for d in week_docs:
        for t in d.get("tags", []):
            tag_counts[t] = tag_counts.get(t, 0) + 1
    trending = sorted([{"tag": k, "count": v} for k, v in tag_counts.items()],
                      key=lambda x: -x["count"])[:12]

    reactions_total = sum(d.get("reaction_total", 0) for d in week_docs)
    memers = len({d.get("author_user_id") for d in week_docs})

    return {
        "school_code": code, "window": window, "total_memes": total,
        "moods": moods, "trending": trending,
        "stats": {"memes_today": len(today), "memes_week": len(week_docs),
                  "reactions_week": reactions_total, "active_memers": memers},
        "headline": (f"{moods[0]['label']} season" if total else "Quiet campus"),
    }


@api_router.get("/leaderboard")
async def leaderboard(school_code: str):
    code = school_code.strip().upper()
    week_ago = now_utc() - timedelta(days=7)
    docs = await db.memes.find({"school_code": code, "hidden": False,
                                "created_at": {"$gte": week_ago}}).to_list(500)
    memes = [Meme.from_mongo(d) for d in docs]
    memes.sort(key=lambda m: (-m.reaction_total, -m.comment_count))
    return {"memes": [serialize(m) for m in memes[:10]]}


@api_router.get("/profile")
async def profile(school_code: str, user_id: str):
    code = school_code.strip().upper()
    user = await db.users.find_one({"user_id": user_id})
    if not user:
        raise HTTPException(404, "Unknown user")
    docs = await db.memes.find({"school_code": code, "author_user_id": user_id}).to_list(500)
    total_reactions = sum(d.get("reaction_total", 0) for d in docs)
    tag_counts: Dict[str, int] = {}
    for d in docs:
        for t in d.get("tags", []):
            tag_counts[t] = tag_counts.get(t, 0) + 1
    top_tag = max(tag_counts, key=lambda k: tag_counts[k]) if tag_counts else None
    comments_made = await db.comments.count_documents({"user_id": user_id})

    badges = []
    if len(docs) >= 1:
        badges.append({"label": "First Drop", "emoji": "\U0001F423", "color": "#FFF9D9"})
    if len(docs) >= 5:
        badges.append({"label": "Top Memer", "emoji": "\U0001F3C6", "color": "#FFF0FA"})
    if total_reactions >= 25:
        badges.append({"label": "Chaotic Legend", "emoji": "\U0001F32A\uFE0F", "color": "#E9FBF7"})
    if comments_made >= 5:
        badges.append({"label": "Reply Guy", "emoji": "\U0001F4AC", "color": "#FFF9D9"})
    if not badges:
        badges.append({"label": "Fresh Meat", "emoji": "\U0001F95A", "color": "#FFF9D9"})

    return {
        "username": user["username"], "persona": user["persona"], "school_code": code,
        "memes_posted": len(docs), "total_reactions": total_reactions,
        "comments_made": comments_made, "top_tag": top_tag, "badges": badges,
        "memes": [serialize(Meme.from_mongo(d)) for d in
                  sorted(docs, key=lambda d: d["created_at"], reverse=True)],
    }


# ---------------------------------------------------------------- seed
SEED_SCHOOL = "DEMO01"
SEED_MEMES = [
    ("https://images.pexels.com/photos/5088017/pexels-photo-5088017.jpeg?auto=compress&cs=tinysrgb&w=900",
     "physics sir when you ask a doubt 2 mins before the bell", ["physics-sir", "exams"], 0.2, 41),
    ("https://images.pexels.com/photos/1181671/pexels-photo-1181671.jpeg?auto=compress&cs=tinysrgb&w=900",
     "canteen samosa at 11:00 vs 11:02", ["canteen", "chaos"], 0.6, 33),
    ("https://images.pexels.com/photos/6249/sky-nature-clouds-blue.jpg?auto=compress&cs=tinysrgb&w=900",
     "me pretending to understand trigonometry", ["maths", "exams"], 1.4, 27),
    ("https://images.pexels.com/photos/3184465/pexels-photo-3184465.jpeg?auto=compress&cs=tinysrgb&w=900",
     "group project = 1 person + 4 spectators", ["homework", "roast"], 2.2, 52),
    ("https://images.pexels.com/photos/301920/pexels-photo-301920.jpeg?auto=compress&cs=tinysrgb&w=900",
     "attendance guy marking me absent while I'm literally in front of him", ["attendance"], 3.1, 19),
    ("https://images.pexels.com/photos/207691/pexels-photo-207691.jpeg?auto=compress&cs=tinysrgb&w=900",
     "shoutout to the friend who shares notes 10 mins before the test, real love", ["wholesome", "friends"], 4.0, 61),
    ("https://images.pexels.com/photos/159711/books-bookstore-book-reading-159711.jpeg?auto=compress&cs=tinysrgb&w=900",
     "opened the syllabus. closed the syllabus. cooked.", ["exams", "cursed"], 4.6, 44),
    ("https://images.pexels.com/photos/1370295/pexels-photo-1370295.jpeg?auto=compress&cs=tinysrgb&w=900",
     "monday assembly speech, part 47", ["monday", "chaos"], 5.2, 12),
    ("https://images.pexels.com/photos/256541/pexels-photo-256541.jpeg?auto=compress&cs=tinysrgb&w=900",
     "the class clown getting a standing ovation for one joke, absolute goat", ["wholesome", "canteen"], 5.9, 38),
    ("https://images.pexels.com/photos/1181298/pexels-photo-1181298.jpeg?auto=compress&cs=tinysrgb&w=900",
     "wifi in the computer lab is a myth passed down by seniors", ["chaos", "cursed"], 6.4, 23),
]


async def seed_demo():
    if await db.memes.count_documents({"school_code": SEED_SCHOOL}) > 0:
        return
    personas = ["ChaosToaster #4271", "SleepyPigeon #1180", "FeralSamosa #9042",
                "CursedWaffle #3315", "TurboGoblin #7788"]
    seed_users = []
    for i, p in enumerate(personas):
        uid = f"seed-user-{i}"
        await db.users.update_one({"user_id": uid}, {"$set": {
            "user_id": uid, "username": f"ghost{i}", "username_lc": f"ghost{i}",
            "school_code": SEED_SCHOOL, "persona": p, "created_at": now_utc()}}, upsert=True)
        seed_users.append((uid, p))

    rnd = random.Random(7)
    for idx, (url, caption, tags, hours_ago, total) in enumerate(SEED_MEMES):
        uid, persona = seed_users[idx % len(seed_users)]
        counts = empty_reactions()
        left = total
        for r in rnd.sample(REACTIONS, 4):
            take = rnd.randint(1, max(1, left // 2)) if left > 1 else left
            counts[r] = take
            left -= take
            if left <= 0:
                break
        if left > 0:
            counts["LMAO"] += left
        meme = Meme(
            school_code=SEED_SCHOOL, author_user_id=uid, persona=persona, media_url=url,
            media_type="image", caption=caption, tags=[clean_tag(t) for t in tags],
            mood=classify_mood(caption, tags), reactions=counts,
            reaction_total=sum(counts.values()),
            created_at=now_utc() - timedelta(hours=hours_ago * 6),
        )
        await db.memes.insert_one(meme.to_mongo())
    logger.info("seeded demo school DEMO01")


@app.on_event("startup")
async def startup():
    try:
        await run_in_threadpool(init_storage)
        logger.info("object storage initialised")
    except Exception as e:
        logger.error(f"storage init failed: {e}")
    try:
        await seed_demo()
    except Exception as e:
        logger.error(f"seed failed: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
