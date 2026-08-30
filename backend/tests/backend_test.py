"""MemeVote backend tests"""
import os
import io
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/") if os.environ.get("EXPO_PUBLIC_BACKEND_URL") else None
# fallback: read frontend .env
if not BASE_URL:
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().strip('"').rstrip("/")


@pytest.fixture(scope="module")
def s():
    ses = requests.Session()
    ses.headers.update({"Content-Type": "application/json"})
    return ses


@pytest.fixture(scope="module")
def demo_user(s):
    r = s.post(f"{BASE_URL}/api/join", json={"username": "tester01", "school_code": "DEMO01"})
    assert r.status_code == 200, r.text
    return r.json()


# ---------- join ----------
class TestJoin:
    def test_join_success_uppercases_code(self, s):
        r = s.post(f"{BASE_URL}/api/join", json={"username": "tester01", "school_code": "demo01"})
        assert r.status_code == 200
        d = r.json()
        assert d["school_code"] == "DEMO01"
        assert d["user_id"] and d["persona"]

    def test_join_idempotent(self, s):
        r1 = s.post(f"{BASE_URL}/api/join", json={"username": "tester01", "school_code": "DEMO01"}).json()
        r2 = s.post(f"{BASE_URL}/api/join", json={"username": "tester01", "school_code": "DEMO01"}).json()
        assert r1["user_id"] == r2["user_id"]
        assert r1["persona"] == r2["persona"]

    def test_join_rejects_short_username(self, s):
        r = s.post(f"{BASE_URL}/api/join", json={"username": "a", "school_code": "DEMO01"})
        assert r.status_code == 400

    def test_join_rejects_short_school(self, s):
        r = s.post(f"{BASE_URL}/api/join", json={"username": "tester01", "school_code": "ab"})
        assert r.status_code == 400

    def test_join_rejects_banned_username(self, s):
        r = s.post(f"{BASE_URL}/api/join", json={"username": "bitch", "school_code": "DEMO01"})
        assert r.status_code == 400


# ---------- memes list ----------
class TestMemesList:
    def test_seeded_10(self, s, demo_user):
        r = s.get(f"{BASE_URL}/api/memes", params={"school_code": "DEMO01", "user_id": demo_user["user_id"]})
        assert r.status_code == 200
        memes = r.json()["memes"]
        assert len(memes) >= 10
        m = memes[0]
        for k in ("id", "persona", "media_url", "reactions", "reaction_total", "tags", "mood"):
            assert k in m

    def test_school_segregation(self, s):
        r = s.get(f"{BASE_URL}/api/memes", params={"school_code": "TEST99"})
        assert r.status_code == 200
        assert r.json()["memes"] == []

    def test_tag_filter_exams(self, s):
        r = s.get(f"{BASE_URL}/api/memes", params={"school_code": "DEMO01", "tag": "exams"})
        assert r.status_code == 200
        memes = r.json()["memes"]
        assert len(memes) > 0
        for m in memes:
            assert "exams" in m["tags"]


# ---------- create meme / profanity / mood ----------
class TestCreateMeme:
    def test_create_needs_media(self, s, demo_user):
        r = s.post(f"{BASE_URL}/api/memes", json={
            "school_code": "DEMO01", "user_id": demo_user["user_id"],
            "media_url": "", "caption": "hi", "tags": ["exams"],
        })
        assert r.status_code == 400

    def test_profanity_blocked(self, s, demo_user):
        r = s.post(f"{BASE_URL}/api/memes", json={
            "school_code": "DEMO01", "user_id": demo_user["user_id"],
            "media_url": "https://example.com/x.png", "caption": "you bitch", "tags": []
        })
        assert r.status_code == 400

    def test_mood_classification_and_tag_cap(self, s, demo_user):
        r = s.post(f"{BASE_URL}/api/memes", json={
            "school_code": "DEMO01", "user_id": demo_user["user_id"],
            "media_url": "https://example.com/x.png",
            "caption": "wholesome love friends",
            "tags": ["wholesome", "friends", "love", "extra1", "extra2"],
        })
        assert r.status_code == 200
        d = r.json()
        assert d["mood"] == "wholesome"
        assert len(d["tags"]) == 3

    def test_mood_roasts(self, s, demo_user):
        r = s.post(f"{BASE_URL}/api/memes", json={
            "school_code": "DEMO01", "user_id": demo_user["user_id"],
            "media_url": "https://example.com/x.png",
            "caption": "physics sir roast exams cooked", "tags": ["roast"],
        })
        assert r.status_code == 200
        assert r.json()["mood"] == "roasts"


# ---------- reactions ----------
class TestReactions:
    def test_toggle_reaction(self, s, demo_user):
        memes = s.get(f"{BASE_URL}/api/memes", params={"school_code": "DEMO01"}).json()["memes"]
        mid = memes[0]["id"]
        before = memes[0]["reactions"]["W"]
        r1 = s.post(f"{BASE_URL}/api/memes/{mid}/react",
                    json={"user_id": demo_user["user_id"], "reaction": "W"}).json()
        assert r1["reactions"]["W"] == before + 1
        assert "W" in r1["my_reactions"]
        r2 = s.post(f"{BASE_URL}/api/memes/{mid}/react",
                    json={"user_id": demo_user["user_id"], "reaction": "W"}).json()
        assert r2["reactions"]["W"] == before
        assert "W" not in r2["my_reactions"]

    def test_invalid_reaction(self, s, demo_user):
        memes = s.get(f"{BASE_URL}/api/memes", params={"school_code": "DEMO01"}).json()["memes"]
        r = s.post(f"{BASE_URL}/api/memes/{memes[0]['id']}/react",
                   json={"user_id": demo_user["user_id"], "reaction": "OOPS"})
        assert r.status_code == 400


# ---------- reports ----------
class TestReports:
    def test_three_reports_hide(self, s, demo_user):
        # create a new meme to report so we don't hide seed data
        r = s.post(f"{BASE_URL}/api/memes", json={
            "school_code": "REPT99", "user_id": demo_user["user_id"],
            "media_url": "https://example.com/x.png", "caption": "throwaway", "tags": [],
        })
        assert r.status_code == 200
        mid = r.json()["id"]

        # create 3 report users
        for i in range(3):
            u = s.post(f"{BASE_URL}/api/join",
                       json={"username": f"reporter{i}", "school_code": "REPT99"}).json()
            rr = s.post(f"{BASE_URL}/api/memes/{mid}/report",
                        json={"user_id": u["user_id"], "reason": "spam"})
            assert rr.status_code == 200

        listing = s.get(f"{BASE_URL}/api/memes", params={"school_code": "REPT99"}).json()["memes"]
        assert all(m["id"] != mid for m in listing)


# ---------- comments ----------
class TestComments:
    def test_comment_flow(self, s, demo_user):
        memes = s.get(f"{BASE_URL}/api/memes", params={"school_code": "DEMO01"}).json()["memes"]
        mid = memes[0]["id"]
        before = memes[0]["comment_count"]
        r = s.post(f"{BASE_URL}/api/memes/{mid}/comments",
                   json={"user_id": demo_user["user_id"], "text": "lmao real"})
        assert r.status_code == 200
        assert r.json()["text"] == "lmao real"
        g = s.get(f"{BASE_URL}/api/memes/{mid}/comments").json()["comments"]
        assert any(c["text"] == "lmao real" for c in g)
        after_list = s.get(f"{BASE_URL}/api/memes", params={"school_code": "DEMO01"}).json()["memes"]
        after = next(m["comment_count"] for m in after_list if m["id"] == mid)
        assert after == before + 1

    def test_comment_profanity_blocked(self, s, demo_user):
        memes = s.get(f"{BASE_URL}/api/memes", params={"school_code": "DEMO01"}).json()["memes"]
        r = s.post(f"{BASE_URL}/api/memes/{memes[0]['id']}/comments",
                   json={"user_id": demo_user["user_id"], "text": "you bitch"})
        assert r.status_code == 400


# ---------- pulse ----------
class TestPulse:
    def test_pulse_moods_sum(self, s):
        r = s.get(f"{BASE_URL}/api/pulse", params={"school_code": "DEMO01"})
        assert r.status_code == 200
        d = r.json()
        moods = d["moods"]
        keys = {m["key"] for m in moods}
        assert keys == {"roasts", "wholesome", "chaotic"}
        assert sum(m["percent"] for m in moods) == 100
        assert "trending" in d and isinstance(d["trending"], list)
        # hyphenated tag preserved
        tags = {t["tag"] for t in d["trending"]}
        assert "physics-sir" in tags
        assert "stats" in d and "memes_week" in d["stats"]


# ---------- leaderboard ----------
class TestLeaderboard:
    def test_leaderboard_sorted(self, s):
        r = s.get(f"{BASE_URL}/api/leaderboard", params={"school_code": "DEMO01"})
        assert r.status_code == 200
        memes = r.json()["memes"]
        assert 1 <= len(memes) <= 10
        totals = [m["reaction_total"] for m in memes]
        assert totals == sorted(totals, reverse=True)


# ---------- profile ----------
class TestProfile:
    def test_profile_fields(self, s, demo_user):
        r = s.get(f"{BASE_URL}/api/profile",
                  params={"school_code": "DEMO01", "user_id": demo_user["user_id"]})
        assert r.status_code == 200
        d = r.json()
        for k in ("username", "school_code", "memes_posted", "total_reactions", "top_tag", "badges"):
            assert k in d
        assert isinstance(d["badges"], list) and len(d["badges"]) >= 1


# ---------- upload ----------
PNG_1x1 = bytes.fromhex(
    "89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C4890000000D49444154789C6300010000000500010D0A2DB40000000049454E44AE426082"
)


class TestUpload:
    def test_upload_too_large(self, s):
        big = io.BytesIO(b"\0" * (5 * 1024 * 1024 + 10))
        r = requests.post(f"{BASE_URL}/api/upload",
                          files={"file": ("big.png", big, "image/png")},
                          data={"user_id": "anon"})
        assert r.status_code == 413

    def test_upload_wrong_type(self, s):
        r = requests.post(f"{BASE_URL}/api/upload",
                          files={"file": ("hi.txt", io.BytesIO(b"hello"), "text/plain")},
                          data={"user_id": "anon"})
        assert r.status_code == 400

    def test_upload_ok_and_serve(self, s):
        r = requests.post(f"{BASE_URL}/api/upload",
                          files={"file": ("ok.png", io.BytesIO(PNG_1x1), "image/png")},
                          data={"user_id": "anon"})
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["media_type"] == "image"
        assert j["url"].startswith("/api/files/")
        get_r = requests.get(f"{BASE_URL}{j['url']}")
        assert get_r.status_code == 200
        assert len(get_r.content) > 0
