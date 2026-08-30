# MemeVote — PRD

## Original problem statement
Build **MemeVote** — a playful anonymous school meme social app. Students join a school using a
school code, anonymously post memes, react to them, and see a **Meme Pulse** dashboard showing
what their school is currently talking about. Meme Pulse is the standout feature. Light-mode-only,
colorful, premium design (Gumroad + meme culture), Plus Jakarta Sans, pink `#FF5CCF` primary.

## User choices (gathered 2026-06)
- Platform: React Native + Expo mobile app (FastAPI + MongoDB backend)
- Media: Emergent Managed Object Storage (images/video ≤ 5MB)
- Mood classification: keyword + tag rules (no LLM)
- Seeded demo content for school code `DEMO01`
- Extra v1 scope: meme comments + weekly top-memes leaderboard

## Architecture
- **Backend** `/app/backend/server.py` — FastAPI, MongoDB (motor), collections: `users`, `memes`,
  `reactions`, `comments`, `reports`, `files`. Object storage handshake (`/init` → `X-Storage-Key`)
  for uploads; media streamed back through `GET /api/files/{path}`.
- **Frontend** Expo Router: `app/index.tsx` (onboarding) → `app/(tabs)/{feed,post,pulse,profile}`
  with modals `comments/[id]`, `leaderboard`, `rules`. Session (username, school code, persona)
  persisted locally via `@/src/utils/storage`.
- Design tokens in `src/theme.ts`; Plus Jakarta Sans loaded remotely via `expo-font`.
- Tab bar: NativeTabs on iOS 26+, classic floating glass `Tabs` elsewhere.

## User personas
1. **The Class Memer** — posts daily, wants reactions and leaderboard rank.
2. **The Lurker** — scrolls the feed, reacts, never posts.
3. **The Culture Watcher** — opens Meme Pulse to see what the school is talking about today.

## Core requirements (static)
- School-code-based feed segregation, no authentication
- Anonymous generated personas (`ChaosToaster #4271`)
- Image/video upload ≤ 5MB, persistent memes/reactions/tags
- Meme Pulse computed from the current school's posts (mood + trending tags)
- Keyword safety filter + anonymous reporting
- Mobile-first light UI, energetic but clean

## Implemented (2026-06)
- Onboarding with username + school code, demo-code shortcut, local session
- TikTok-style full-screen vertical feed, tag filter chip row, pull-to-refresh
- 6 reactions (W / L / LMAO / SUS / BRO / NO WAY) with bounce + particle burst, toggle semantics
- Post flow: gallery picker (permission-aware), 5MB cap, up to 3 tags, caption, object-storage upload
- Anonymous comment threads per meme
- Meme Pulse: ticker stats, mood donut + bars (Roasts / Wholesome / Chaotic), trending topic pills
  sized by frequency, tap-to-filter feed
- Weekly leaderboard (top 10 by reactions)
- Profile: persona, stats, top tag, playful badges, meme grid, switch school
- Safety: rules screen, keyword filter on usernames/captions/comments, reports with auto-hide at 3
- Demo school `DEMO01` seeded with 10 memes
- Tested: 23/23 backend pytest passing; frontend flows verified end to end

## Backlog
**P0** — none open
**P1**
- Video posts: verify autoplay/pause on a native build (Expo Go/web only partially covers this)
- Feed pagination / infinite scroll beyond 50 memes
- "New memes" badge + auto-refresh when others post
**P2**
- Meme of the day push to the top of Pulse
- Save/bookmark memes
- Emoji-only quick replies on comments
- Streaks and weekly persona rotation

## Next tasks
1. Native build QA for video memes and haptics
2. Feed pagination
3. Optional per-tag Pulse drill-down screen
