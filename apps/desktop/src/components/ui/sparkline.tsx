/**
 * Minimal SVG sparkline. No axes, no labels — just shape.
 *
 * Used inside KpiTile and goal cards. Renders an open-circle marker on
 * the last point so the latest value reads at a glance.
 *
 * Designed for percent / count / minutes / rate values. If `min` / `max`
 * are not provided, derives them from the data with a small padding.
 */
export function Sparkline({
  values,
  width = 96,
  height = 28,
  color = "var(--color-data)",
  minY,
  maxY,
  showLastPoint = true,
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  minY?: number;
  maxY?: number;
  showLastPoint?: boolean;
}) {
  if (values.length < 2) {
    return (
      <span
        style={{
          display: "inline-block",
          width,
          height,
          color: "var(--color-subtle)",
          fontSize: 11,
          textAlign: "center",
          lineHeight: `${height}px`,
        }}
      >
        —
      </span>
    );
  }
  const lo = minY ?? Math.min(...values);
  const hi = maxY ?? Math.max(...values);
  const range = hi - lo || 1;
  const padY = 2;
  const padX = 2;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const points = values.map((v, i) => {
    const x = padX + (i / (values.length - 1)) * innerW;
    const y = padY + innerH - ((v - lo) / range) * innerH;
    return [x, y] as const;
  });
  const d = points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const last = points[points.length - 1]!;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="trend sparkline"
      style={{ display: "block" }}
    >
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} />
      {showLastPoint ? (
        <circle
          cx={last[0]}
          cy={last[1]}
          r={2.5}
          fill="#fff"
          stroke={color}
          strokeWidth={1.25}
        />
      ) : null}
    </svg>
  );
}
