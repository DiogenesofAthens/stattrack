// Loads the snapshot in public/data for the dashboard. The page is a Server
// Component, so this runs while `next build` prerenders it: the data ships in
// the HTML, and a malformed file fails the build instead of the page.
//
// scoring-leaders.json is still generated, to keep the full set of API
// response shapes, but the page reads the same players from players.json.
import gameLogsJson from "@/public/data/game-logs.json";
import insightsJson from "@/public/data/insights.json";
import metaJson from "@/public/data/meta.json";
import playersJson from "@/public/data/players.json";
import scoringLeadersJson from "@/public/data/scoring-leaders.json";
import {
  checkConsistency,
  parseGameLogs,
  parseInsights,
  parseMeta,
  parsePlayers,
  parseScoringLeaders,
  RECENT_GAMES,
  type Snapshot,
} from "@/lib/snapshot";
import type { Insight, Player, SnapshotInfo } from "@/types/nba";

export interface Dashboard {
  players: Player[];
  insights: Insight[];
  info: SnapshotInfo;
}

// NBA dates are Eastern; formatting in one zone keeps the build deterministic.
const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});

// "2026-12-12" is a calendar date, not an instant: read it at noon Eastern so
// no time zone moves it to another day.
function formatDay(isoDate: string): string {
  return DATE_FORMAT.format(new Date(`${isoDate}T12:00:00-05:00`));
}

function formatInstant(isoTimestamp: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(isoTimestamp)
    ? formatDay(isoTimestamp)
    : DATE_FORMAT.format(new Date(isoTimestamp));
}

export function getDashboard(): Dashboard {
  const snapshot: Snapshot = {
    players: parsePlayers(playersJson),
    scoringLeaders: parseScoringLeaders(scoringLeadersJson),
    insights: parseInsights(insightsJson),
    gameLogs: parseGameLogs(gameLogsJson),
    meta: parseMeta(metaJson),
  };
  checkConsistency(snapshot);

  const gamesById = new Map(
    snapshot.gameLogs.players.map((p) => [p.player_id, p.games.map((g) => g.pts)])
  );
  const { meta } = snapshot;

  return {
    players: snapshot.players.players.map((p) => ({
      id: String(p.player_id),
      rank: p.rank,
      name: p.name,
      team: p.team,
      gp: p.gp,
      ppg: p.pts,
      rpg: p.reb,
      apg: p.ast,
      fgPct: p.fg_pct,
      fg3Pct: p.fg3_pct,
      ftPct: p.ft_pct,
    })),
    insights: snapshot.insights.insights.map((i) => ({
      id: String(i.player_id),
      badge: i.alert,
      playerName: i.name,
      team: i.team,
      stat: i.last5_avg_pts,
      seasonAvg: i.season_avg_pts,
      deltaPct: i.delta_pct,
      statLabel: `PPG, ${RECENT_GAMES} most recent games`,
      games: gamesById.get(i.player_id) ?? [],
    })),
    info: {
      season: meta.season.replace("-", "–"),
      seasonType: meta.season_type,
      capturedOn: formatInstant(meta.captured_at),
      lastGameOn: meta.last_game_date ? formatDay(meta.last_game_date) : null,
    },
  };
}
