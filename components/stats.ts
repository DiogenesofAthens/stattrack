import type { Player } from "@/types/nba";

export type StatKey = "gp" | "ppg" | "rpg" | "apg" | "fgPct" | "fg3Pct" | "ftPct";

export interface StatColumn {
  key: StatKey;
  label: string; // table header
  title: string; // full name, for the header tooltip and chart title
  percent: boolean; // stored 0 to 1, shown 0 to 100
}

export const STAT_COLUMNS: StatColumn[] = [
  { key: "gp", label: "GP", title: "Games played", percent: false },
  { key: "ppg", label: "PTS", title: "Points per game", percent: false },
  { key: "rpg", label: "REB", title: "Rebounds per game", percent: false },
  { key: "apg", label: "AST", title: "Assists per game", percent: false },
  { key: "fgPct", label: "FG%", title: "Field goal percentage", percent: true },
  { key: "fg3Pct", label: "3P%", title: "Three point percentage", percent: true },
  { key: "ftPct", label: "FT%", title: "Free throw percentage", percent: true },
];

export function statValue(player: Player, column: StatColumn): number {
  const v = player[column.key];
  return column.percent ? v * 100 : v;
}

export function formatStat(player: Player, column: StatColumn): string {
  if (column.key === "gp") return String(player.gp);
  return statValue(player, column).toFixed(1);
}
