# Swish

A premium NBA statistics app for iOS, built with React Native and Expo. Focused on unique insights, clean design, and real-time data.

[第二阶段设计与验收记录](prototype/phase2.md) · [原始交互原型](prototype/swish-home.html)

## Features

- **Home** shows up to ten performances from finished games, five at first. Each row opens a game card or a same-season comparison. All future matchups remain visible.
- **Games** show a pinned score, pre-game injuries and matchups, win probability, a post-game recap, period leads, top players and team box scores. Live game details refresh every 15 seconds.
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

## Content updates without a client release

Keep the existing `{ success, data, meta }` responses and stable IDs. Sources, ranking, translation, model choice and editorial revisions can change on the server within these fields. New media types or interactions still need app support.

| Endpoint | Client behavior |
| --- | --- |
| `/api/v2/nba/translated-news` | Preserve `data.articles` order and `meta.pagination.hasMore` / `nextPage`. On light pre-game days, optional `data.headlines` selects up to three home stories. An empty array hides the section. Omit the field for the legacy filtered selection. |
| `/api/v2/nba/translated-news/:id` | Return the same article ID, plain-text `title` and `content`, optional `author`, `authorAvatar`, `publishedTime` and `images` (HTTPS URL array). The feed shows the first image and the detail shows all. Use a new image URL when replacing a cached asset. |
| `/api/v1/nba/todayTopPerformers?date=YYYYMMDD&scope=briefs` | Match each `data.performers[].insight` by both `competitionId` and player `id`. Missing text leaves the stats and comparison available. Pull to refresh reloads briefs. |
| `/api/v1/nba/games/:id/summary` | Finals only. Show `data.summary` as plain text with optional heading `data.title` or a label based on `data.source`. Long text expands in place. |
| `/api/v1/nba/games/:id` | Optional `data.recapTitle` overrides the home highlight. Optional `data.winProbability` contains ordered tuples `[period, secondsLeft, homeProbability, awayScore, homeScore]` with home probability from 0 to 1. Press and drag to inspect. Scheduled games and fewer than two points hide the chart. |

Changing a prompt does not replace an existing story. Publish the updated record and invalidate the affected server cache (including `game_summary_<id>` for a revised recap). Verify the response after a refresh or reopening once client caches expire. No extra request is made for the chart.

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

## OTA updates

Swish uses [EAS Update](https://docs.expo.dev/eas-update/getting-started/) with the `appVersion` runtime policy. Builds check at launch without waiting for a download. A downloaded update takes effect on the next cold start. The app can launch offline from the embedded bundle or the last usable update.

The first OTA-capable version needs a new native build. Use a clean checkout of `main` and `npm ci`. EAS generates native projects from `app.config.js`. Do not use older local iOS or Android projects to verify updates. For native dependency, SDK or native configuration changes, bump `expo.version` and the package version, then rebuild. Incrementing the build number alone does not change the runtime.

For a JavaScript or asset change, check `eas project:info` for `@askar.alim/swish`, match the installed app version and use the corresponding environment. The iOS preview command is

```bash
eas update --platform ios --channel preview --environment preview --message "Describe the tested change"
```

On a matching preview build, launch online, allow time to download, then quit and reopen. Verify the change and an offline launch. After release approval, publish from the same commit to the production environment.

```bash
eas update --platform ios --channel production --environment production --message "Describe the tested change"
```

Use the release build or TestFlight for final verification. Expo Go does not test the production channel. The EAS environment supplies update variables independently of `eas.json` build variables. Keep the Swish ECS API endpoint consistent. Record the update group ID. To recover, republish a known-good group for the same platform, channel and runtime using `eas update:republish`.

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
