interface SparklineProps {
  values: number[]; // oldest first
  average: number; // drawn as a dashed reference line
  highlightLast: number; // how many of the newest values to emphasize
  color: string; // stroke for the highlighted stretch
  label: string; // accessible description
}

const W = 240;
const H = 40;
const PAD = 3;

// A plain SVG, so it renders on the server with no chart library.
export default function Sparkline({ values, average, highlightLast, color, label }: SparklineProps) {
  if (values.length < 2) return null;

  const lo = Math.min(...values, average);
  const hi = Math.max(...values, average);
  const span = hi - lo || 1;
  const x = (i: number) => PAD + (i / (values.length - 1)) * (W - 2 * PAD);
  const y = (v: number) => H - PAD - ((v - lo) / span) * (H - 2 * PAD);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const split = Math.max(0, values.length - highlightLast);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="h-10 w-full overflow-visible"
      role="img"
      aria-label={label}
    >
      <line
        x1={PAD}
        x2={W - PAD}
        y1={y(average)}
        y2={y(average)}
        stroke="#64748b"
        strokeWidth={1}
        strokeDasharray="3 3"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points={points.slice(0, split + 1).join(" ")}
        fill="none"
        stroke="#475569"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points={points.slice(split).join(" ")}
        fill="none"
        stroke={color}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
