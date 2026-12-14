// Snapshot data: the raw NBA.com capture, the JSON files the site serves from
// public/data, and the code that turns one into the other.
//
// The players, scoring-leaders and insights files keep the response shapes of
// the retired FastAPI routes (GET /api/players, /api/scoring-leaders and
// /api/insights), so their fields stay snake_case. buildSnapshot reproduces
// those routes' logic (stattrack-api/routers/*.py) on a captured season.
//
// This module runs inside Next.js and directly under Node, which strips the
// types from scripts/snapshot/build.ts and the tests. Keep it to erasable
// TypeScript syntax (no enums, namespaces or parameter properties) and import
// nothing through the @/ alias.

export type Alert = "hot" | "cold" | "watch";

export interface ApiPlayer {
  player_id: number;
  name: string;
  team: string;
  gp: number;
  pts: number;
  reb: number;
  ast: number;
  fg_pct: number; // 0 to 1
  fg3_pct: number; // 0 to 1
  ft_pct: number; // 0 to 1
  rank: number;
}

export interface PlayersResponse {
  players: ApiPlayer[];
}

export interface ApiScoringLeader {
  player_id: number;
  name: string;
  team: string;
  pts: number;
}

export interface ScoringLeadersResponse {
  players: ApiScoringLeader[];
}

export interface ApiInsight {
  player_id: number;
  name: string;
  team: string;
  alert: Alert;
  season_avg_pts: number;
  last5_avg_pts: number;
  delta_pct: number;
}

export interface InsightsResponse {
  insights: ApiInsight[];
}

// Not an API shape: the API never served game logs. Games run oldest first.
export interface ApiGame {
  game_date: string; // YYYY-MM-DD
  matchup: string; // e.g. "LAL vs. BOS" or "LAL @ BOS"
  pts: number;
}

export interface GameLogsResponse {
  players: { player_id: number; games: ApiGame[] }[];
}

export interface SnapshotMeta {
  season: string; // e.g. "2026-27"
  season_type: string; // e.g. "Regular Season"
  source: string;
  captured_at: string; // ISO 8601 timestamp
  last_game_date: string | null; // YYYY-MM-DD of the newest game in the logs
}

export interface Snapshot {
  players: PlayersResponse;
  scoringLeaders: ScoringLeadersResponse;
  insights: InsightsResponse;
  gameLogs: GameLogsResponse;
  meta: SnapshotMeta;
}

// What scripts/snapshot/capture.js returns: NBA.com result sets cut down to
// the columns we use. game_logs is keyed by player ID and lists newest first,
// as NBA.com does.
export interface RawTable {
  headers: string[];
  rows: unknown[][];
}

export interface RawCapture {
  format: "stattrack-capture/1";
  source: string;
  captured_at: string;
  season: string;
  season_type: string;
  leaders: RawTable;
  game_logs: Record<string, RawTable>;
}

export const TOP_N = 10;
export const RECENT_GAMES = 5;
export const HOT_THRESHOLD = 0.15; // last 5 at least 15% above the season average
export const COLD_THRESHOLD = -0.15; // last 5 at least 15% below it

const ALERT_ORDER: Record<Alert, number> = { hot: 0, cold: 1, watch: 2 };

export function classify(recentAvg: number, seasonAvg: number): Alert {
  if (seasonAvg === 0) return "watch";
  const delta = (recentAvg - seasonAvg) / seasonAvg;
  if (delta >= HOT_THRESHOLD) return "hot";
  if (delta <= COLD_THRESHOLD) return "cold";
  return "watch";
}

// One decimal place. Python's round() breaks exact ties to even and this
// rounds them up, which can only matter on a value ending in exactly .x5.
export function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

const MONTHS: Record<string, string> = {
  JAN: "01", FEB: "02", MAR: "03", APR: "04", MAY: "05", JUN: "06",
  JUL: "07", AUG: "08", SEP: "09", OCT: "10", NOV: "11", DEC: "12",
};

// NBA.com game logs date games like "DEC 12, 2026". Returns "2026-12-12".
export function parseNbaDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const match = /^([A-Z]{3}) (\d{1,2}), (\d{4})$/.exec(value.trim().toUpperCase());
  const month = match ? MONTHS[match[1]] : undefined;
  if (!match || !month) throw new Error(`Unrecognized NBA.com game date: "${value}"`);
  return `${match[3]}-${month}-${match[2].padStart(2, "0")}`;
}

function columnReader(table: RawTable, where: string) {
  return (row: unknown[], name: string): unknown => {
    const i = table.headers.indexOf(name);
    if (i < 0) throw new Error(`${where} has no ${name} column`);
    return row[i];
  };
}

function asNumber(v: unknown, what: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${what} is not a number: ${JSON.stringify(v)}`);
  return v;
}

function asString(v: unknown, what: string): string {
  if (typeof v !== "string" || v === "") throw new Error(`${what} is not a string: ${JSON.stringify(v)}`);
  return v;
}

export interface BuildResult {
  snapshot: Snapshot;
  warnings: string[];
}

// Turns a capture into the files under public/data. Unlike the old
// /api/insights route, a missing or empty game log is an error here: the
// route quietly used the season average and labeled the player "watch".
export function buildSnapshot(raw: RawCapture): BuildResult {
  const warnings: string[] = [];
  const col = columnReader(raw.leaders, "leaders");

  const players: ApiPlayer[] = raw.leaders.rows.slice(0, TOP_N).map((row, i) => {
    const what = `leaders row ${i + 1}`;
    return {
      player_id: asNumber(col(row, "PLAYER_ID"), `${what} PLAYER_ID`),
      name: asString(col(row, "PLAYER"), `${what} PLAYER`),
      team: asString(col(row, "TEAM"), `${what} TEAM`),
      gp: asNumber(col(row, "GP"), `${what} GP`),
      pts: asNumber(col(row, "PTS"), `${what} PTS`),
      reb: asNumber(col(row, "REB"), `${what} REB`),
      ast: asNumber(col(row, "AST"), `${what} AST`),
      fg_pct: asNumber(col(row, "FG_PCT"), `${what} FG_PCT`),
      fg3_pct: asNumber(col(row, "FG3_PCT"), `${what} FG3_PCT`),
      ft_pct: asNumber(col(row, "FT_PCT"), `${what} FT_PCT`),
      rank: asNumber(col(row, "RANK"), `${what} RANK`),
    };
  });
  if (players.length === 0) throw new Error("The capture has no league leaders");

  const gameLogs: GameLogsResponse = { players: [] };
  const insights: ApiInsight[] = [];

  for (const p of players) {
    const table = raw.game_logs[String(p.player_id)];
    if (!table || table.rows.length === 0) {
      throw new Error(`No game log for ${p.name} (${p.player_id}); recapture before building`);
    }
    const gcol = columnReader(table, `game log ${p.player_id}`);
    const newestFirst: ApiGame[] = table.rows.map((row, i) => ({
      game_date: parseNbaDate(asString(gcol(row, "GAME_DATE"), `${p.name} game ${i + 1} GAME_DATE`)),
      matchup: asString(gcol(row, "MATCHUP"), `${p.name} game ${i + 1} MATCHUP`),
      pts: asNumber(gcol(row, "PTS"), `${p.name} game ${i + 1} PTS`),
    }));
    if (newestFirst.length !== p.gp) {
      warnings.push(`${p.name}: ${newestFirst.length} games in the log but GP is ${p.gp} in the leaders table`);
    }

    const recent = newestFirst.slice(0, RECENT_GAMES);
    const recentAvg = recent.reduce((sum, g) => sum + g.pts, 0) / recent.length;
    insights.push({
      player_id: p.player_id,
      name: p.name,
      team: p.team,
      alert: classify(recentAvg, p.pts),
      season_avg_pts: round1(p.pts),
      last5_avg_pts: round1(recentAvg),
      delta_pct: p.pts ? round1(((recentAvg - p.pts) / p.pts) * 100) : 0,
    });
    gameLogs.players.push({ player_id: p.player_id, games: [...newestFirst].reverse() });
  }

  // Array.prototype.sort is stable, so ties keep scoring rank order, as the
  // route's Python sort did.
  insights.sort((a, b) => ALERT_ORDER[a.alert] - ALERT_ORDER[b.alert]);

  const allDates = gameLogs.players.flatMap((p) => p.games.map((g) => g.game_date)).sort();

  return {
    snapshot: {
      players: { players },
      scoringLeaders: {
        players: players.map(({ player_id, name, team, pts }) => ({ player_id, name, team, pts })),
      },
      insights: { insights },
      gameLogs,
      meta: {
        season: raw.season,
        season_type: raw.season_type,
        source: raw.source,
        captured_at: raw.captured_at,
        last_game_date: allDates.at(-1) ?? null,
      },
    },
    warnings,
  };
}

// The files under public/data, by name, exactly as the build writes them.
export function serializeSnapshot(s: Snapshot): Record<string, string> {
  const json = (data: unknown) => JSON.stringify(data, null, 2) + "\n";
  return {
    "players.json": json(s.players),
    "scoring-leaders.json": json(s.scoringLeaders),
    "insights.json": json(s.insights),
    "game-logs.json": json(s.gameLogs),
    "meta.json": json(s.meta),
  };
}

// ---------------------------------------------------------------------------
// Reading the files back. Each parser checks the shape field by field and
// throws with the path of the first bad value, so a bad refresh fails
// `next build` instead of rendering a broken page.

function fail(path: string, expected: string, got: unknown): never {
  throw new Error(`Snapshot data: ${path} should be ${expected}, got ${JSON.stringify(got)}`);
}

function obj(v: unknown, path: string): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(path, "an object", v);
  return v as Record<string, unknown>;
}

function list(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path, "an array", v);
  return v;
}

function num(o: Record<string, unknown>, key: string, path: string): number {
  const v = o[key];
  if (typeof v !== "number" || !Number.isFinite(v)) fail(`${path}.${key}`, "a number", v);
  return v;
}

function str(o: Record<string, unknown>, key: string, path: string): string {
  const v = o[key];
  if (typeof v !== "string") fail(`${path}.${key}`, "a string", v);
  return v;
}

function isoDate(o: Record<string, unknown>, key: string, path: string): string {
  const v = str(o, key, path);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) fail(`${path}.${key}`, "a YYYY-MM-DD date", v);
  return v;
}

export function parsePlayers(data: unknown): PlayersResponse {
  const root = obj(data, "players.json");
  return {
    players: list(root.players, "players.json players").map((item, i) => {
      const path = `players.json players[${i}]`;
      const p = obj(item, path);
      return {
        player_id: num(p, "player_id", path),
        name: str(p, "name", path),
        team: str(p, "team", path),
        gp: num(p, "gp", path),
        pts: num(p, "pts", path),
        reb: num(p, "reb", path),
        ast: num(p, "ast", path),
        fg_pct: num(p, "fg_pct", path),
        fg3_pct: num(p, "fg3_pct", path),
        ft_pct: num(p, "ft_pct", path),
        rank: num(p, "rank", path),
      };
    }),
  };
}

export function parseScoringLeaders(data: unknown): ScoringLeadersResponse {
  const root = obj(data, "scoring-leaders.json");
  return {
    players: list(root.players, "scoring-leaders.json players").map((item, i) => {
      const path = `scoring-leaders.json players[${i}]`;
      const p = obj(item, path);
      return {
        player_id: num(p, "player_id", path),
        name: str(p, "name", path),
        team: str(p, "team", path),
        pts: num(p, "pts", path),
      };
    }),
  };
}

export function parseInsights(data: unknown): InsightsResponse {
  const root = obj(data, "insights.json");
  return {
    insights: list(root.insights, "insights.json insights").map((item, i) => {
      const path = `insights.json insights[${i}]`;
      const p = obj(item, path);
      const alert = str(p, "alert", path);
      if (!Object.hasOwn(ALERT_ORDER, alert)) fail(`${path}.alert`, "hot, cold or watch", alert);
      return {
        player_id: num(p, "player_id", path),
        name: str(p, "name", path),
        team: str(p, "team", path),
        alert: alert as Alert,
        season_avg_pts: num(p, "season_avg_pts", path),
        last5_avg_pts: num(p, "last5_avg_pts", path),
        delta_pct: num(p, "delta_pct", path),
      };
    }),
  };
}

export function parseGameLogs(data: unknown): GameLogsResponse {
  const root = obj(data, "game-logs.json");
  return {
    players: list(root.players, "game-logs.json players").map((item, i) => {
      const path = `game-logs.json players[${i}]`;
      const p = obj(item, path);
      return {
        player_id: num(p, "player_id", path),
        games: list(p.games, `${path}.games`).map((g, j) => {
          const gpath = `${path}.games[${j}]`;
          const game = obj(g, gpath);
          return {
            game_date: isoDate(game, "game_date", gpath),
            matchup: str(game, "matchup", gpath),
            pts: num(game, "pts", gpath),
          };
        }),
      };
    }),
  };
}

// A calendar date, or a timestamp with Z or an offset. A timestamp without a
// zone would render a different day depending on the build machine.
const CAPTURED_AT = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

export function parseMeta(data: unknown): SnapshotMeta {
  const m = obj(data, "meta.json");
  const last = m.last_game_date;
  const capturedAt = str(m, "captured_at", "meta.json");
  if (!CAPTURED_AT.test(capturedAt) || Number.isNaN(Date.parse(capturedAt))) {
    fail("meta.json.captured_at", "a YYYY-MM-DD date or an ISO timestamp with a zone", capturedAt);
  }
  return {
    season: str(m, "season", "meta.json"),
    season_type: str(m, "season_type", "meta.json"),
    source: str(m, "source", "meta.json"),
    captured_at: capturedAt,
    last_game_date: last === null ? null : isoDate(m, "last_game_date", "meta.json"),
  };
}

// Cross-file checks: every file describes the same players.
export function checkConsistency(s: Snapshot): void {
  const ids = new Set(s.players.players.map((p) => p.player_id));
  const check = (file: string, playerIds: number[]) => {
    for (const id of playerIds) {
      if (!ids.has(id)) throw new Error(`Snapshot data: ${file} lists player ${id}, who is not in players.json`);
    }
  };
  check("scoring-leaders.json", s.scoringLeaders.players.map((p) => p.player_id));
  check("insights.json", s.insights.insights.map((p) => p.player_id));
  check("game-logs.json", s.gameLogs.players.map((p) => p.player_id));
  for (const log of s.gameLogs.players) {
    for (let i = 1; i < log.games.length; i++) {
      if (log.games[i - 1].game_date > log.games[i].game_date) {
        throw new Error(`Snapshot data: game-logs.json games for ${log.player_id} are not oldest first`);
      }
    }
  }
}
