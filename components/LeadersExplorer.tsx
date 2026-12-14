"use client";

import { useState } from "react";
import StatBarChart from "@/components/StatBarChart";
import { STAT_COLUMNS, formatStat, statValue, type StatKey } from "@/components/stats";
import type { Player } from "@/types/nba";

type SortKey = "rank" | StatKey;
type SortDir = "asc" | "desc";

interface LeadersExplorerProps {
  players: Player[];
}

// The stat table and bar chart share one sort: the chart always shows the
// sorted column (points when sorted by rank), in table order.
export default function LeadersExplorer({ players }: LeadersExplorerProps) {
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const column = STAT_COLUMNS.find((c) => c.key === sortKey);
  const chartColumn = column ?? STAT_COLUMNS.find((c) => c.key === "ppg")!;

  const sorted = [...players].sort((a, b) => {
    const diff = column ? statValue(a, column) - statValue(b, column) : a.rank - b.rank;
    // Break ties by scoring rank so the order is stable either way.
    return (sortDir === "asc" ? diff : -diff) || a.rank - b.rank;
  });

  function sortBy(key: SortKey) {
    if (key === sortKey) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      // Rank reads best first ascending; every stat column reads best first descending.
      setSortDir(key === "rank" ? "asc" : "desc");
    }
  }

  const ariaSort = (key: SortKey) =>
    key === sortKey ? (sortDir === "asc" ? "ascending" : "descending") : "none";
  // aria-sort carries the direction for screen readers, so the arrow is visual only.
  const arrow = (key: SortKey) =>
    key === sortKey ? <span aria-hidden="true">{sortDir === "asc" ? " ▲" : " ▼"}</span> : null;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
      <div className="xl:col-span-3 rounded-xl bg-slate-800 border border-slate-700 p-3 sm:p-5">
        <p className="text-xs font-medium uppercase tracking-widest text-slate-400 mb-4">
          Top {players.length} · Per game averages
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <caption className="sr-only">
              The season&apos;s top {players.length} scorers. Select a column header to sort; the chart follows the sort.
            </caption>
            <thead>
              <tr className="border-b border-slate-700 text-xs text-slate-400">
                <th scope="col" aria-sort={ariaSort("rank")} className="py-2 pr-2 text-right font-medium">
                  <button type="button" onClick={() => sortBy("rank")} className="hover:text-slate-100" title="Scoring rank" aria-label="Rank">
                    #{arrow("rank")}
                  </button>
                </th>
                <th scope="col" className="sticky left-0 bg-slate-800 py-2 px-2 text-left font-medium">Player</th>
                {STAT_COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={ariaSort(c.key)}
                    className={`py-2 px-2 text-right font-medium whitespace-nowrap ${c.key === sortKey ? "text-sky-400" : ""}`}
                  >
                    <button type="button" onClick={() => sortBy(c.key)} className="hover:text-slate-100" title={c.title}>
                      {c.label}
                      {arrow(c.key)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {sorted.map((p) => (
                <tr key={p.id} className="hover:bg-slate-700/30">
                  <td className="py-2 pr-2 text-right text-xs text-slate-400">{p.rank}</td>
                  <th scope="row" className="sticky left-0 bg-slate-800 py-2 px-2 text-left font-semibold text-slate-100 sm:whitespace-nowrap min-w-28">
                    {p.name}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">{p.team}</span>
                  </th>
                  {STAT_COLUMNS.map((c) => (
                    <td
                      key={c.key}
                      className={`py-2 px-2 text-right ${c.key === sortKey ? "font-semibold text-sky-300" : "text-slate-300"}`}
                    >
                      {formatStat(p, c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="xl:col-span-2">
        <StatBarChart
          title={`${chartColumn.title}${column ? "" : ", by scoring rank"}`}
          unit={chartColumn.percent ? "%" : chartColumn.label}
          decimals={chartColumn.key === "gp" ? 0 : 1}
          labels={sorted.map((p) => p.name)}
          values={sorted.map((p) => statValue(p, chartColumn))}
        />
      </div>
    </div>
  );
}
