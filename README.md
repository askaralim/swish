# Swish

A premium NBA statistics app for iOS, built with React Native and Expo. Focused on unique insights, clean design, and real-time data.

[第二阶段设计与验收记录](prototype/phase2.md) · [原始交互原型](prototype/swish-home.html)

## Features

- **Home** shows up to ten performances from finished games, five at first. Each row opens a game card or a same-season comparison. All future matchups remain visible.
- **Games** show a pinned score, pre-game injuries and matchups, a post-game recap, period leads, top players and team box scores. Live game details refresh every 15 seconds.
- **Teams** have conference standings, a five-game margin chart, a schedule and a sortable roster.
- **Players** have a five-game comparison against their season averages, a log, career stats and a profile. Tap a game in the chart to open its performance card.
- **Rankings** use the current day in China independently of the home feed. Season categories are separate. GIS adds the win bonus only at the final.
- **我的** keeps followed teams, players and bookmarked performances on this device. Cards can be shared on iOS and downloaded as PNG on web. ECS push delivery remains paused.
- **News** is available from the home header, with selected headlines on light pre-game days.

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
- **Cards** — `react-native-view-shot`, `expo-media-library`, `html2canvas-pro` (web)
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
