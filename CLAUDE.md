@AGENTS.md
@NOTES.md

# StatTrack frontend

## Overview

StatTrack is an NBA analytics dashboard: Next.js App Router, TypeScript, Tailwind CSS 4 and Chart.js. The page is a Server Component prerendered at build time from a snapshot in `public/data/*.json`. There is no backend: the FastAPI service at `api.kirkwessman.com` has been offline since October 2026 (Railway: "Application not found").

Follow `AGENTS.md`: read the bundled docs under `node_modules/next/dist/docs/` before relying on remembered Next.js behavior.

## Data flow

1. `scripts/snapshot/capture.js` runs in a browser tab on nba.com and returns a raw capture: the top 10 scorers plus each one's game log. stats.nba.com blocks scripted requests from servers and terminals, so the capture only works from a real browser.
2. The capture is saved in `data/captures/<YYYY-MM-DD>.json` and committed. These files are the source of truth.
3. `npm run snapshot:build -- data/captures/<file>` runs `buildSnapshot` in `lib/snapshot.ts` and writes `public/data/`: `players.json`, `scoring-leaders.json`, `insights.json`, `game-logs.json` and `meta.json`.
4. `lib/data.ts` imports those files, validates them with the parsers in `lib/snapshot.ts`, and maps them to the view types in `types/nba.ts`. A malformed file fails `next build`.
5. `app/page.tsx` renders the dashboard. `LeadersExplorer` (stat table and chart sharing one sort) is the only client component besides the chart.

README.md has the daily and manual refresh procedures. The separate /cap route uses data/cap-2026-27.json and lib/cap.ts for the two-team salary screen. Update its data date, restrictions and thresholds together when refreshing the cap sheets.

### Rules that keep it honest

- `players.json`, `scoring-leaders.json` and `insights.json` keep the retired API's snake_case response shapes, and `buildSnapshot` reproduces its router logic exactly. A 2026-12-13 parity run against `stattrack-api/routers/*.py` produced identical values. Change the alert rule (5 most recent games vs. season average, ±15%) only on purpose, and update the tests and README with it.
- `buildSnapshot` throws when a game log is missing. It never falls back to the season average, as the old route did.
- The snapshot covers only the top 10 scorers. League averages, totals or pace need a data source that has them. The one league figure, 1,230 games, comes from the schedule.
- `lib/snapshot.ts`, `scripts/` and the tests run under plain Node with type stripping. That means erasable TypeScript only (enforced by `erasableSyntaxOnly`), relative imports with a `.ts` extension, and no `@/` alias.
- NBA.com's terms allow its stats for news or private, non-commercial use with prominent credit to NBA.com. Keep the NBA.com credit in the banner. See NOTES.md for the source and scheduling decisions.

## Verification

Before a change is done, run `npm run lint`, `npm test` and `npm run build`. `npm test` also validates the committed `public/data` files and fails if they differ from a rebuild of the newest capture, so regenerate them with `snapshot:build` and never edit them by hand.

## Repository and production

- Branch: `main`. Remote: `https://github.com/DiogenesofAthens/stattrack` (public).
- Production: `https://stattrack.kirkwessman.com` on Vercel (project `stattrack`, Node 24.x). A push to `main` deploys it. Commit, push or deploy only when Kirk asks.
- `NOTES.md` is gitignored and local only. It holds the START HERE board, the session log and the strategy notes, and is imported at the top of this file. Never commit or push it.
