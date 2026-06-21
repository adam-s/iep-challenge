// Inline SVG sparkline. Pure rendering — no axes, no tooltip — small enough
// to embed in a table cell or a card header.

type Point = { value: number };

export function Sparkline({
  data,
  width = 96,
  height = 24,
  strokeClassName = "stroke-primary",
}: {
  data: Point[];
  width?: number;
  height?: number;
  strokeClassName?: string;
}) {
  if (data.length === 0) {
    return (
      <span className="text-xs text-muted-foreground" aria-label="no data">
        —
      </span>
    );
  }
  if (data.length === 1) {
    // Single point renders as a dot at the center.
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        <circle
          cx={width / 2}
          cy={height / 2}
          r={2}
          className={strokeClassName}
          fill="currentColor"
        />
      </svg>
    );
  }
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = width / (data.length - 1);
  const points = data
    .map((d, i) => {
      const x = i * stepX;
      const y = height - ((d.value - min) / range) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      <polyline
        fill="none"
        strokeWidth={1.5}
        className={strokeClassName}
        points={points}
      />
    </svg>
  );
}
