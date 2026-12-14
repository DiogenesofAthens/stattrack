import SiteHeader from "@/components/SiteHeader";
import MetricCard from "@/components/MetricCard";
import LeadersExplorer from "@/components/LeadersExplorer";
import InsightAlert from "@/components/InsightAlert";
import { getDashboard } from "@/lib/data";
import { COLD_THRESHOLD, HOT_THRESHOLD, RECENT_GAMES } from "@/lib/snapshot";
import type { MetricSummary, Player } from "@/types/nba";

// Fixed by the schedule, not read from the snapshot: each of the 30 teams
// plays 82 regular season games, and every game involves two teams.
const SEASON_GAMES: MetricSummary = {
  label: "Regular season games",
  value: ((30 * 82) / 2).toLocaleString("en-US"),
  detail: "Scheduled: 30 teams × 82 games ÷ 2",
};

// Computed from players.json, which holds NBA.com's top 10 scorers. The
// snapshot has no team or league totals, so league averages, three pointers
// made and pace cannot be derived from it.
function playerMetrics(players: Player[]): MetricSummary[] {
  if (players.length === 0) return [];
  const n = players.length;
  const leader = players.reduce((best, p) => (p.ppg > best.ppg ? p : best));
  const meanPpg = players.reduce((sum, p) => sum + p.ppg, 0) / n;
  const bestFg = players.reduce((best, p) => (p.fgPct > best.fgPct ? p : best));
  return [
    {
      label: "Scoring leader PPG",
      value: leader.ppg.toFixed(1),
      detail: `${leader.name}, ${leader.team}`,
    },
    {
      label: `Top ${n} average PPG`,
      value: meanPpg.toFixed(1),
      detail: `Mean of the ${n} leading scorers`,
    },
    {
      label: `Best FG% in top ${n}`,
      value: `${(bestFg.fgPct * 100).toFixed(1)}%`,
      detail: `${bestFg.name}, ${bestFg.team}`,
    },
  ];
}

const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;

export default function Page() {
  const { players, insights, info } = getDashboard();
  const metrics = [SEASON_GAMES, ...playerMetrics(players)];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <SiteHeader section="dashboard" />
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 space-y-7">
        <div className="flex flex-wrap gap-3 justify-between items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">{info.season} {info.seasonType}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">NBA scoring leaders</h1>
          </div>
          <div className="text-sm text-slate-300 sm:text-right">
            {info.lastGameOn && <p>Games through {info.lastGameOn}</p>}
            <p className="text-xs text-slate-400">Captured {info.capturedOn} · <a href="https://www.nba.com/stats/leaders" className="text-sky-300 underline underline-offset-2">NBA.com</a></p>
          </div>
        </div>

        <section>
          <h2 className="sr-only">League snapshot</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {metrics.map((m) => (
              <MetricCard key={m.label} metric={m} />
            ))}
          </div>
        </section>

        <section>
          <LeadersExplorer players={players} />
        </section>

        <section>
          <h2 className="text-xs font-medium uppercase tracking-widest text-slate-400 mb-1">
            Scoring streaks
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Average points in each player&apos;s {RECENT_GAMES} most recent games against their season average. Hot
            is {pct(HOT_THRESHOLD)} or more above it. Cold is {pct(COLD_THRESHOLD)} or more below. Anything between is
            watch.
          </p>
          {insights.length === 0 ? (
            <p className="text-sm text-slate-400">No anomaly alerts in this snapshot.</p>
          ) : (
            <div className="grid items-start grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {insights.map((insight) => (
                <InsightAlert key={insight.id} insight={insight} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
