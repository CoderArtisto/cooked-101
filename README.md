# MemeVote 🎭

An anonymous, school-scoped meme social app. Students join with a **school code**, drop memes,
react with `W / L / LMAO / SUS / BRO / NO WAY`, comment anonymously, and watch **Meme Pulse** —
a playful Bloomberg terminal for school culture.

## Stack

| Layer | Tech |
|---|---|
| Mobile app | React Native + Expo SDK 54, expo-router (file based routing) |
| Styling | React Native StyleSheet + design tokens (`src/theme.ts`), Plus Jakarta Sans |
| Animation | react-native-reanimated (reaction bounce + confetti particles) |
| Charts | react-native-svg (mood donut) |
| Backend | FastAPI (Python) |
| Database | MongoDB (motor) |
| Media | Emergent Managed Object Storage (images/video up to 5MB) |

## Features

- **Onboarding** — username + school code, stored locally, no auth. Anonymous persona
  (`ChaosToaster #4271`) generated deterministically per user.
- **Feed** — TikTok-style full-screen vertical pager, scoped to your school code, filterable by tag.
- **Post** — pick image/video (max 5MB), up to 3 tags, optional caption.
- **Reactions** — 6 reaction types, bounce + particle burst, toggle on/off, live counts.
- **Comments** — anonymous threads per meme.
- **Meme Pulse** — mood meter (Roasts / Wholesome / Chaotic) from keyword classification of
  captions + tags, trending topic pills sized by frequency, live ticker stats.
- **Leaderboard** — top memes of the last 7 days for your school.
- **Profile** — persona, stats, top tag, playful badges, meme grid.
- **Safety** — community rules screen, keyword filter on captions/comments/usernames,
  anonymous reporting (auto-hide at 3 reports).

## Project structure

```
backend/
  server.py           FastAPI app: memes, reactions, comments, pulse, leaderboard, uploads, seed
frontend/
  app/
    _layout.tsx       fonts, providers, stack
    index.tsx         onboarding
    (tabs)/           feed · post · pulse · profile
    comments/[id].tsx anonymous comment thread (modal)
    leaderboard.tsx   weekly top memes (modal)
    rules.tsx         safety rules (modal)
  src/
    api.ts            fetch helpers + media upload (web/native branches)
    session.tsx       local session (username, school code, persona)
    theme.ts          colors, fonts, spacing, radii, reactions
    components/       MemeCard, Donut, Confetti, Toast
```

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/join` | create/resolve a user + persona |
| POST | `/api/upload` | multipart media upload (≤5MB) |
| GET | `/api/files/{path}` | stream stored media |
| POST | `/api/memes` | create a meme |
| GET | `/api/memes` | feed for a school (`school_code`, `tag`, `user_id`) |
| POST | `/api/memes/{id}/react` | toggle a reaction |
| POST | `/api/memes/{id}/report` | anonymous report |
| GET/POST | `/api/memes/{id}/comments` | comment thread |
| GET | `/api/pulse` | mood meter + trending topics + ticker stats |
| GET | `/api/leaderboard` | top memes this week |
| GET | `/api/profile` | stats + badges + user memes |

## Setup

Backend (`backend/.env`):

```
MONGO_URL=mongodb://localhost:27017
DB_NAME=test_database
EMERGENT_LLM_KEY=...        # used for Emergent Object Storage
```

Frontend (`frontend/.env`): `EXPO_PUBLIC_BACKEND_URL` points at the API host.

```bash
cd backend && pip install -r requirements.txt && uvicorn server:app --host 0.0.0.0 --port 8001
cd frontend && yarn install && yarn start
```

On first boot the backend seeds the demo school **`DEMO01`** with 10 memes so Pulse and the
leaderboard have data.

## Design system

Light mode only. Background `#FFFDF8`, surface `#FFFFFF`, text `#171717`, pink `#FF5CCF` (primary),
yellow `#FFE45E`, mint `#55D6BE`, purple `#A78BFA`, border `#E8E5E0`. Cards 16px radius,
buttons 12px, tags/reactions full pills.
