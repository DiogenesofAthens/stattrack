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
      <header className="border-b border-slate-800 px-6 py-4 flex items-center gap-3">
        <span className="text-sky-400 font-black text-lg tracking-tight">
          STAT<span className="text-slate-100">TRACK</span>
        </span>
        <span className="text-slate-400 text-sm">NBA Analytics Dashboard</span>
        <span className="ml-auto rounded-full bg-sky-500/10 border border-sky-500/20 px-3 py-0.5 text-xs text-sky-400 font-medium">
          {info.season} Season
        </span>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 space-y-8">
        <div className="rounded-lg border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm text-sky-300">
          {info.season} {info.seasonType.toLowerCase()}, captured {info.capturedOn}
          {info.lastGameOn ? ` (newest game: ${info.lastGameOn})` : ""}. A snapshot refreshed by hand, not live.
          Data:{" "}
          <a href="https://www.nba.com/stats" className="font-medium underline underline-offset-2 hover:text-sky-200">
            NBA.com
          </a>
          .
        </div>

        <section>
          <h2 className="text-xs font-medium uppercase tracking-widest text-slate-400 mb-4">
            League snapshot, {info.season} {info.seasonType.toLowerCase()}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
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
            Anomaly Alerts
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Average points in each player&apos;s {RECENT_GAMES} most recent games against their season average. Hot
            is {pct(HOT_THRESHOLD)} or more above it, cold {pct(COLD_THRESHOLD)} or more below; anything between is
            watch.
          </p>
          {insights.length === 0 ? (
            <p className="text-sm text-slate-400">No anomaly alerts in this snapshot.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
