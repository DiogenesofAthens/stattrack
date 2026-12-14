import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildSnapshot,
  checkConsistency,
  classify,
  parseGameLogs,
  parseInsights,
  parseMeta,
  parseNbaDate,
  parsePlayers,
  parseScoringLeaders,
  round1,
  serializeSnapshot,
  type RawCapture,
} from "./snapshot.ts";

const LEADER_HEADERS = ["PLAYER_ID", "RANK", "PLAYER", "TEAM", "GP", "PTS", "REB", "AST", "FG_PCT", "FG3_PCT", "FT_PCT"];
const GAME_HEADERS = ["GAME_DATE", "MATCHUP", "WL", "PTS"];

// Newest game first, as NBA.com lists them.
function log(pts: number[]) {
  return {
    headers: GAME_HEADERS,
    rows: pts.map((p, i) => [`DEC ${String(20 - i).padStart(2, "0")}, 2026`, "AAA vs. BBB", "W", p]),
  };
}

function capture(): RawCapture {
  return {
    format: "stattrack-capture/1",
    source: "stats.nba.com",
    captured_at: "2026-12-21T09:00:00.000Z",
    season: "2026-27",
    season_type: "Regular Season",
    leaders: {
      headers: LEADER_HEADERS,
      rows: [
        [1, 1, "Steady Scorer", "AAA", 6, 30.0, 5.0, 5.0, 0.5, 0.4, 0.9],
        [2, 2, "Cold Shooter", "BBB", 6, 28.0, 4.0, 6.0, 0.45, 0.35, 0.8],
        [3, 3, "Hot Hand", "CCC", 6, 25.0, 7.0, 3.0, 0.55, 0.38, 0.85],
      ],
    },
    game_logs: {
      "1": log([30, 31, 29, 30, 30, 30]),
      "2": log([20, 22, 21, 23, 20, 62]),
      "3": log([40, 30, 30, 30, 30, 0]),
    },
  };
}

test("classify uses the route's 15% thresholds, inclusive", () => {
  assert.equal(classify(115, 100), "hot");
  assert.equal(classify(114.9, 100), "watch");
  assert.equal(classify(85, 100), "cold");
  assert.equal(classify(85.1, 100), "watch");
  assert.equal(classify(50, 0), "watch");
});

test("round1 rounds to one decimal", () => {
  assert.equal(round1(18.0077), 18);
  assert.equal(round1(-25.04), -25);
  assert.equal(round1(30.8000000001), 30.8);
});

test("parseNbaDate reads NBA.com game dates", () => {
  assert.equal(parseNbaDate("DEC 12, 2026"), "2026-12-12");
  assert.equal(parseNbaDate("Jan 3, 2027"), "2027-01-03");
  assert.equal(parseNbaDate("2026-11-05T00:00:00"), "2026-11-05");
  assert.throws(() => parseNbaDate("12/12/2026"), /Unrecognized/);
});

test("buildSnapshot reproduces the API shapes and alert logic", () => {
  const { snapshot, warnings } = buildSnapshot(capture());
  assert.deepEqual(warnings, []);

  assert.deepEqual(snapshot.players.players[0], {
    player_id: 1, name: "Steady Scorer", team: "AAA", gp: 6, pts: 30,
    reb: 5, ast: 5, fg_pct: 0.5, fg3_pct: 0.4, ft_pct: 0.9, rank: 1,
  });
  assert.deepEqual(snapshot.scoringLeaders.players.map((p) => Object.keys(p)), [
    ["player_id", "name", "team", "pts"],
    ["player_id", "name", "team", "pts"],
    ["player_id", "name", "team", "pts"],
  ]);

  // The last 5 games are the newest 5; the 6th (62 or 0 points) is ignored.
  // Sorted hot, cold, watch.
  assert.deepEqual(snapshot.insights.insights, [
    { player_id: 3, name: "Hot Hand", team: "CCC", alert: "hot", season_avg_pts: 25, last5_avg_pts: 32, delta_pct: 28 },
    { player_id: 2, name: "Cold Shooter", team: "BBB", alert: "cold", season_avg_pts: 28, last5_avg_pts: 21.2, delta_pct: -24.3 },
    { player_id: 1, name: "Steady Scorer", team: "AAA", alert: "watch", season_avg_pts: 30, last5_avg_pts: 30, delta_pct: 0 },
  ]);

  const games = snapshot.gameLogs.players[0].games;
  assert.equal(games[0].game_date, "2026-12-15");
  assert.equal(games.at(-1)?.game_date, "2026-12-20");
  assert.equal(snapshot.meta.last_game_date, "2026-12-20");
  assert.equal(snapshot.meta.season, "2026-27");
  checkConsistency(snapshot);
});

test("buildSnapshot keeps scoring order among equal alerts", () => {
  const raw = capture();
  raw.game_logs["2"] = log([28, 28, 28, 28, 28, 28]);
  raw.game_logs["3"] = log([25, 25, 25, 25, 25, 25]);
  const ids = buildSnapshot(raw).snapshot.insights.insights.map((i) => i.player_id);
  assert.deepEqual(ids, [1, 2, 3]);
});

test("buildSnapshot refuses a missing game log instead of guessing", () => {
  const raw = capture();
  delete raw.game_logs["2"];
  assert.throws(() => buildSnapshot(raw), /No game log for Cold Shooter/);
});

test("buildSnapshot warns when a log disagrees with GP", () => {
  const raw = capture();
  raw.game_logs["1"] = log([30, 30, 30, 30, 30]);
  assert.match(buildSnapshot(raw).warnings[0], /5 games in the log but GP is 6/);
});

test("parsers reject malformed files with the path of the bad value", () => {
  assert.throws(() => parseInsights({ insights: [{ alert: "hot" }] }), /insights\[0\]\.player_id/);
  assert.throws(
    () => parseInsights({ insights: [{ player_id: 1, name: "A", team: "B", alert: "warm" }] }),
    /alert should be hot, cold or watch/
  );
  assert.throws(() => parsePlayers({ players: {} }), /players\.json players should be an array/);
  const meta = { season: "2026-27", season_type: "R", source: "s", captured_at: "2026-12-14T00:59:01.041Z", last_game_date: "2026-12-13" };
  assert.equal(parseMeta(meta).captured_at, meta.captured_at);
  assert.equal(parseMeta({ ...meta, captured_at: "2026-10-21" }).captured_at, "2026-10-21");
  assert.throws(() => parseMeta({ ...meta, last_game_date: "Dec 1" }), /last_game_date should be a YYYY-MM-DD date/);
  // No zone: the day shown would depend on the build machine's time zone.
  assert.throws(() => parseMeta({ ...meta, captured_at: "2026-12-14T03:00:00" }), /captured_at should be/);
  assert.throws(() => parseMeta({ ...meta, captured_at: "x" }), /captured_at should be/);
});

// The committed files are what the site renders, so check them directly.
const DATA = join(import.meta.dirname, "../public/data");
const read = (name: string): unknown => JSON.parse(readFileSync(join(DATA, name), "utf8"));

test("committed snapshot files are valid and consistent", () => {
  const snapshot = {
    players: parsePlayers(read("players.json")),
    scoringLeaders: parseScoringLeaders(read("scoring-leaders.json")),
    insights: parseInsights(read("insights.json")),
    gameLogs: parseGameLogs(read("game-logs.json")),
    meta: parseMeta(read("meta.json")),
  };
  checkConsistency(snapshot);
  assert.equal(snapshot.players.players.length, 10);
});

test("committed alerts match the classification rule", () => {
  // Holds for the 2025-26 snapshot the Python route produced and for any
  // snapshot built by buildSnapshot.
  for (const i of parseInsights(read("insights.json")).insights) {
    assert.equal(classify(i.last5_avg_pts, i.season_avg_pts), i.alert, i.name);
    assert.equal(round1(((i.last5_avg_pts - i.season_avg_pts) / i.season_avg_pts) * 100), i.delta_pct, i.name);
  }
});

const CAPTURES = join(import.meta.dirname, "../data/captures");
const captureFiles = existsSync(CAPTURES) ? readdirSync(CAPTURES).filter((f) => f.endsWith(".json")).sort() : [];
const loadCapture = (name: string) => JSON.parse(readFileSync(join(CAPTURES, name), "utf8")) as RawCapture;

test("every committed capture rebuilds to valid data", () => {
  for (const name of captureFiles) checkConsistency(buildSnapshot(loadCapture(name)).snapshot);
});

test("public/data is exactly what the newest capture builds", (t) => {
  const newest = captureFiles.at(-1);
  if (!newest) return t.skip("no captures committed");
  const files = serializeSnapshot(buildSnapshot(loadCapture(newest)).snapshot);
  for (const [name, text] of Object.entries(files)) {
    assert.equal(readFileSync(join(DATA, name), "utf8"), text, `${name} differs from a rebuild of ${newest}; run npm run snapshot:build`);
  }
});
