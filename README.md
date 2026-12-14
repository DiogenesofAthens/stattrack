# StatTrack

StatTrack is an NBA analytics dashboard for the current season's top scorers. It shows their per-game averages in a sortable table and chart, and flags hot and cold scoring stretches.

## Stack

- Next.js 16 (App Router) and React 19, prerendered as a static page
- TypeScript, Tailwind CSS 4, Chart.js
- Data: snapshots of NBA.com stats, captured in a browser and built into JSON

## Architecture

The page is a Server Component that reads `public/data/*.json` at build time, so the data ships in the HTML. Only the stat table and chart run in the browser, because they share a sort.

The data files are built from raw captures in `data/captures/`:

| File | Contents |
|---|---|
| `players.json` | Top 10 scorers by PPG: games played, points, rebounds, assists and shooting percentages |
| `scoring-leaders.json` | The same 10 players, with points only |
| `insights.json` | One hot, cold or watch alert per player |
| `game-logs.json` | Each player's points by game, oldest first |
| `meta.json` | Season, capture time and date of the newest game |

The first three keep the response shapes of the retired FastAPI service (`stattrack-api`). `lib/snapshot.ts` reproduces its logic and was checked against it.

An alert compares a player's average over their 5 most recent games with their season average. Hot means 15% or more above it, cold means 15% or more below, and anything in between is watch.

## Refreshing the data

stats.nba.com blocks scripted requests from servers and terminals, so the capture runs in a browser:

1. Open https://www.nba.com/stats/leaders in Chrome, then the DevTools console (⌥⌘J).
2. Paste in `scripts/snapshot/capture.js` and press Return. If Chrome first asks you to type `allow pasting`, do that. The script makes 11 requests, half a second apart, and stores its result in `window.stattrackCapture`.
3. In the console, run `copy(stattrackCapture.text); stattrackCapture.sha256`. This copies the capture to the clipboard and prints its hash.
4. In the repo, with the date the capture was made (Eastern time):
   ```bash
   pbpaste > data/captures/YYYY-MM-DD.json
   shasum -a 256 data/captures/YYYY-MM-DD.json   # must match the console's hash
   npm run snapshot:build -- data/captures/YYYY-MM-DD.json
   ```
   The build rewrites `public/data/` and prints the season, the date of the newest game and the alert counts.
5. Run `npm test` and `npm run build`, then commit the capture together with the regenerated files. `npm test` fails if `public/data` differs from what the newest capture builds.

The build stops with an error if any player's game log is missing. It prints a warning if a log's game count disagrees with that player's games played.

## Development

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # snapshot logic and committed data
npm run lint
npm run build
```

Node 24 or later is required: the tests and the snapshot script run TypeScript directly.

## Known limitations

- The data is a hand-refreshed snapshot, not live.
- Only the top 10 scorers are covered, so there are no team or league totals. The one league figure, 1,230 regular season games, comes from the schedule: 30 teams × 82 games ÷ 2.
- Data comes from NBA.com, whose terms allow non-commercial use with credit to NBA.com.
