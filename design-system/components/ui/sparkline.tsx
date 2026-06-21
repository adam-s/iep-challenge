import { cn } from "@/lib/utils";

// Sparkline — a tiny inline trend line. Pure SVG, no chart dependency. Stroke is
// `currentColor`, so set the color with a text-* utility (defaults to accent).
export function Sparkline({
  data,
  width = 144,
  height = 40,
  className,
}: {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  if (data.length < 2) return null;
  const pad = 3;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const step = width / (data.length - 1);
  const pts = data.map((d, i) => {
    const x = i * step;
    const y = pad + (height - pad * 2) * (1 - (d - min) / range);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = pts[pts.length - 1].split(",");
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      className={cn("text-primary", className)}
      aria-hidden
    >
      <polyline
        points={pts.join(" ")}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r={2} fill="currentColor" />
    </svg>
  );
}
