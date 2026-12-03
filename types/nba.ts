export interface Player {
  id: string;
  name: string;
  team: string;
  ppg: number;
  fgPct: number; // 0 to 1, as NBA.com reports it
  position: string;
}

export interface Insight {
  id: string;
  badge: "hot" | "cold" | "watch";
  playerName: string;
  team: string;
  stat: number;
  seasonAvg: number;
  statLabel: string;
}

export interface MetricSummary {
  label: string;
  value: string;
  detail: string; // where the value comes from, shown under it
}

export interface ScoringLeader {
  player_id: number;
  name: string;
  team: string;
  pts: number;
}
