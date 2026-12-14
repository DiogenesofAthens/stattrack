// View types for the dashboard. The snake_case file shapes live in
// lib/snapshot.ts; lib/data.ts maps them to these.

export interface Player {
  id: string;
  rank: number;
  name: string;
  team: string;
  gp: number;
  ppg: number;
  rpg: number;
  apg: number;
  fgPct: number; // 0 to 1, as NBA.com reports it
  fg3Pct: number; // 0 to 1
  ftPct: number; // 0 to 1
}

export interface Insight {
  id: string;
  badge: "hot" | "cold" | "watch";
  playerName: string;
  team: string;
  stat: number;
  seasonAvg: number;
  deltaPct: number;
  statLabel: string;
  games: number[]; // points per game, oldest first; empty if the snapshot has no game logs
}

export interface MetricSummary {
  label: string;
  value: string;
  detail: string; // where the value comes from, shown under it
}

export interface SnapshotInfo {
  season: string; // display form, e.g. "2026–27"
  seasonType: string;
  capturedOn: string; // e.g. "Dec 13, 2026"
  lastGameOn: string | null; // date of the newest game in the logs, if known
}
