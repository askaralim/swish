# Swish

A premium NBA statistics app for iOS, built with React Native and Expo. Focused on unique insights, clean design, and real-time data.

[第二阶段设计与验收记录](prototype/phase2.md) · [原始交互原型](prototype/swish-home.html)

## Highlights

- **Swish Score (GIS)** — Proprietary Game Impact Score with tier labels (MVP, Elite, Starter, etc.). Shows who dominated each game at a glance.
- **Player Performance Cards** — View any player's game stats on a shareable card; save as PNG to your device or share.
- **AI Game Summary** — Post-game AI match recaps (AI INSIGHTS) for finished games.
- **Player Comparison** — Choose a team and opponent from any daily star to compare same-season averages, shooting percentages and appearances.
- **Chinese-Localized** — UI and translated NBA news for Chinese-speaking users.

## Features

### Games & Live Data
- **Games Dashboard** — Followed games first, full future slates and up to ten daily stars with stat-based notes.
- **Game Details** — Collapsing header, live auto-refresh (10s for live games), period scores, team stats.
- **Statistical Comparison** — FG%, 3P%, Points in Paint, rebounds, assists, etc., with proportional bars.
- **Pre-Game Context** — Season series history, injury reports by team.

### Teams & Players
- **Team Profiles** — Roster, schedule, recent results, team leaders.
- **Player Profiles** — Career stats, bio, game logs.
- **Top Players Leaderboard** — Daily GIS, points, rebounds and assists for today and the previous two days, plus season categories.

### News & More
- **NBA News** — Translated news via existing deep links.
- **Conference Standings** — East/West rankings with playoff seeding badges.
- **我的关注** — Followed matchups, player lines, recent results and upcoming fixtures. Settings manage local favorites, reminder preferences, GIS help and privacy. ECS push delivery is paused.

### Technical
- Local team logo assets for fast loading.
- Network resilience via `NetInfo` for offline/online recovery.
- Dark-first design with consistent motion and layout.
- Private backend (`nba-stats-api`) for data aggregation.

## Tech Stack

- **Framework** — [Expo SDK 58](https://expo.dev/) (React Native)
- **Routing** — [Expo Router](https://docs.expo.dev/router/introduction/)
- **Data** — [TanStack React Query](https://tanstack.com/query/latest)
- **Network** — `@react-native-community/netinfo`
- **Cards** — `react-native-view-shot`, `expo-media-library`
- **Backend** — `nba-stats-api` (Express/Node.js)

## Setup

### 1. Install
```bash
npm install
```

### 2. API Configuration
The default in `src/services/api.ts` and the EAS profiles in `eas.json` use `https://api.swishinsight.com` (Swish ECS). To test a local API, override `EXPO_PUBLIC_API_URL` in your local Expo environment. Use the computer’s LAN address on a physical iPhone.

### 3. Run
```bash
npx expo start -- --clear
```

## Project Structure

```
swish/
├── app/
│   ├── _layout.tsx
│   ├── (tabs)/
│   │   ├── index.tsx    # Games feed
│   │   ├── teams.tsx    # Standings
│   │   ├── players.tsx  # Stats leaderboard
│   │   └── about.tsx    # Following and settings
│   ├── game/[id].tsx
│   ├── game/[id]/player/[playerId].tsx  # Performance Card
│   ├── playerComparison/[id1]/[id2].tsx
│   ├── team/[id].tsx
│   └── player/[id].tsx
├── src/
│   ├── components/
│   ├── services/
│   ├── constants/
│   ├── types/
│   └── utils/
└── assets/
```

## Roadmap

- [x] Core Games Feed
- [x] Game Details & AI Summary
- [x] Standings
- [x] Team & Player Profiles
- [x] News Feed
- [x] Player Performance Cards
- [x] Player Comparison
- [x] Daily search and on-device favorites
- [ ] Complete phase-two iPhone regression before release

## Related documentation

- Monorepo docs index: [`../../docs/README.md`](../../docs/README.md)
- API v1 response schemas: [`../../docs/API_V1_SCHEMAS.md`](../../docs/API_V1_SCHEMAS.md)

---

*Swish is not affiliated with ESPN or the NBA. All data is aggregated from third-party sources.*
