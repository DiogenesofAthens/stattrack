import Sparkline from "@/components/Sparkline";
import { RECENT_GAMES } from "@/lib/snapshot";
import type { Insight } from "@/types/nba";

interface InsightAlertProps {
  insight: Insight;
}

const BADGE_STYLES: Record<Insight["badge"], string> = {
  hot: "bg-orange-500/20 text-orange-400 border border-orange-500/30",
  cold: "bg-sky-500/20 text-sky-400 border border-sky-500/30",
  watch: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
};

const BADGE_LABELS: Record<Insight["badge"], string> = {
  hot: "🔥 Hot",
  cold: "🧊 Cold",
  watch: "👁 Watch",
};

// Tailwind's orange-400, sky-400 and amber-400, to match the badges.
const LINE_COLORS: Record<Insight["badge"], string> = {
  hot: "#fb923c",
  cold: "#38bdf8",
  watch: "#fbbf24",
};

export default function InsightAlert({ insight }: InsightAlertProps) {
  const isAbove = insight.deltaPct >= 0;
  const n = insight.games.length;

  return (
    <div className="rounded-xl bg-slate-800 border border-slate-700 p-3 sm:p-5 flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <span
          className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_STYLES[insight.badge]}`}
        >
          {BADGE_LABELS[insight.badge]}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-100">
            {insight.playerName}{" "}
            <span className="text-slate-400 font-normal text-xs whitespace-nowrap">· {insight.team}</span>
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{insight.statLabel}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-bold text-slate-100 tabular-nums">{insight.stat.toFixed(1)}</p>
          <p className={`text-xs font-medium tabular-nums ${isAbove ? "text-emerald-400" : "text-rose-400"}`}>
            {isAbove ? "▲" : "▼"} {Math.abs(insight.deltaPct).toFixed(1)}% vs {insight.seasonAvg.toFixed(1)}
          </p>
        </div>
      </div>
      {n >= 2 && (
        <div>
          <Sparkline
            values={insight.games.map(game => game.pts)}
            average={insight.seasonAvg}
            highlightLast={RECENT_GAMES}
            color={LINE_COLORS[insight.badge]}
            label={`Points in each of ${insight.playerName}'s ${n} games, oldest first, with the last ${Math.min(RECENT_GAMES, n)} highlighted. Dashed line: season average of ${insight.seasonAvg.toFixed(1)}.`}
          />
          <p className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>{n} games</span>
            <span>Dashed line · season average</span>
          </p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-sky-300">Game log</summary>
            <ol className="mt-2 max-h-60 overflow-y-auto divide-y divide-slate-700">
              {[...insight.games].reverse().map((game, index) => (
                <li className="flex justify-between gap-2 py-2 pr-2 text-xs tabular-nums" key={game.game_date}>
                  <time className="text-slate-400">{game.game_date}</time>
                  <span>{game.matchup}</span>
                  <strong className={index < RECENT_GAMES ? "text-sky-300" : ""}>{game.pts} PTS</strong>
                </li>
              ))}
            </ol>
          </details>
        </div>
      )}
    </div>
  );
}
