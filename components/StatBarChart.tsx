"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  type ChartOptions,
  type TooltipItem,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

interface StatBarChartProps {
  title: string;
  unit: string; // tooltip suffix, e.g. "PTS" or "%"
  decimals: number; // tooltip precision
  labels: string[]; // drawn top to bottom
  values: number[];
}

export default function StatBarChart({ title, unit, decimals, labels, values }: StatBarChartProps) {
  const options: ChartOptions<"bar"> = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 250 },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#1e293b",
        titleColor: "#94a3b8",
        bodyColor: "#f1f5f9",
        borderColor: "#334155",
        borderWidth: 1,
        padding: 10,
        callbacks: {
          label: (ctx: TooltipItem<"bar">) =>
            ` ${(ctx.parsed.x as number).toFixed(decimals)}${unit === "%" ? "%" : ` ${unit}`}`,
        },
      },
    },
    scales: {
      x: {
        min: 0,
        ticks: { color: "#64748b", font: { size: 11 } },
        grid: { color: "rgba(51,65,85,0.5)" },
        border: { color: "rgba(51,65,85,0.5)" },
      },
      y: {
        ticks: { color: "#cbd5e1", font: { size: 12 }, crossAlign: "far" },
        grid: { display: false },
        border: { display: false },
      },
    },
  };

  const data = {
    labels,
    datasets: [
      {
        label: title,
        data: values,
        backgroundColor: "rgba(99,179,237,0.55)",
        borderColor: "rgba(99,179,237,0.9)",
        borderWidth: 1,
        borderRadius: 3,
        maxBarThickness: 24,
      },
    ],
  };

  return (
    <div className="rounded-xl bg-slate-800 border border-slate-700 p-5 h-full">
      <p className="text-xs font-medium uppercase tracking-widest text-slate-400 mb-4">{title}</p>
      <div className="h-[360px]">
        {/* The table beside the chart carries the same numbers for screen readers. */}
        <Bar data={data} options={options} aria-hidden="true" />
      </div>
    </div>
  );
}
