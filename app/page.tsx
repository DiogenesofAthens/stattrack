"use client";

import MetricCard from "@/components/MetricCard";
import ScoringLeadersChart from "@/components/ScoringLeadersChart";
import PlayerList from "@/components/PlayerList";
import InsightAlert from "@/components/InsightAlert";
import { usePlayers } from "@/hooks/usePlayers";
import { useInsights } from "@/hooks/useInsights";
import { useScoringLeaders } from "@/hooks/useScoringLeaders";
import type { MetricSummary, Player } from "@/types/nba";

// Fixed by the schedule, not read from the snapshot: each of the 30 teams
// plays 82 regular season games, and every game involves two teams.
const SEASON_GAMES: MetricSummary = {
  label: "Regular season games",
  value: (30 * 82 / 2).toLocaleString("en-US"),
  detail: "30 teams × 82 games ÷ 2",
};

const PLAYER_METRIC_COUNT = 3;

// Computed from public/data/players.json, which holds NBA.com's top 10
// scorers. The snapshot has no team or league totals, so league averages,
// three pointers made and pace cannot be derived from it.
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

export default function Page() {
  const { players, loading: playersLoading, error: playersError } = usePlayers();
  const { insights, loading: insightsLoading, error: insightsError } = useInsights();
  const { leaders, loading: leadersLoading } = useScoringLeaders();
  const metrics = [SEASON_GAMES, ...playerMetrics(players)];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-4 flex items-center gap-3">
        <span className="text-sky-400 font-black text-lg tracking-tight">
          STAT<span className="text-slate-100">TRACK</span>
        </span>
        <span className="text-slate-600 text-sm">NBA Analytics Dashboard</span>
        <span className="ml-auto rounded-full bg-sky-500/10 border border-sky-500/20 px-3 py-0.5 text-xs text-sky-400 font-medium">
          2025–26 Season
        </span>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 space-y-8">
        <div className="rounded-lg border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm text-sky-300">
          Static snapshot of the final 2025–26 regular season, from NBA.com data captured Oct 21, 2026. Live updates are paused.
        </div>
        {playersError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
            Player data could not be loaded.
          </div>
        )}
        {/* Metric summary row */}
        <section>
          <h2 className="text-xs font-medium uppercase tracking-widest text-slate-500 mb-4">
            League snapshot, 2025–26 regular season
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {metrics.map((m) => (
              <MetricCard key={m.label} metric={m} />
            ))}
            {playersLoading &&
              Array.from({ length: PLAYER_METRIC_COUNT }, (_, n) => (
                <div
                  key={n}
                  className="rounded-xl bg-slate-800 border border-slate-700 h-32 animate-pulse"
                />
              ))}
          </div>
        </section>

        {/* Trend chart + player list */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {leadersLoading ? (
              <div className="rounded-xl bg-slate-800 border border-slate-700 h-64 animate-pulse" />
            ) : (
              <ScoringLeadersChart leaders={leaders} />
            )}
          </div>
          <div>
            {playersLoading ? (
              <div className="rounded-xl bg-slate-800 border border-slate-700 h-64 animate-pulse" />
            ) : (
              <PlayerList players={players} />
            )}
          </div>
        </section>

        {/* Insights / anomalies */}
        <section>
          <h2 className="text-xs font-medium uppercase tracking-widest text-slate-500 mb-4">
            Anomaly Alerts
          </h2>
          {insightsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-xl bg-slate-800 border border-slate-700 h-16 animate-pulse"
                />
              ))}
            </div>
          ) : insightsError || insights.length === 0 ? (
            <p className="text-sm text-slate-500">
              {insightsError ? `Could not load anomaly alerts: ${insightsError}` : "No anomaly alerts in this snapshot."}
            </p>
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
