import type { MetricSummary } from "@/types/nba";

interface MetricCardProps {
  metric: MetricSummary;
}

export default function MetricCard({ metric }: MetricCardProps) {
  return (
    <div className="rounded-xl bg-slate-800 border border-slate-700 p-3 sm:p-5 flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-widest text-slate-400">
        {metric.label}
      </span>
      <span className="text-3xl font-bold text-slate-100">{metric.value}</span>
      <span className="text-sm text-slate-400">{metric.detail}</span>
    </div>
  );
}
