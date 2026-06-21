"use client";

/**
 * Sessions × intervals heatmap for interval-recording goals. Each row
 * = one session, each column = one interval within the session.
 * Filled cells = behavior observed, hairline cells = not.
 *
 * Reveals "when in the observation period" patterns — e.g., behavior
 * peaks at the start and tapers, or vice versa.
 */
export function IntervalHeatmap({
  sessions,
}: {
  sessions: Array<{ capturedAt: number; cells: boolean[] }>;
}) {
  if (sessions.length === 0) {
    return (
      <div
        style={{
          padding: 20,
          color: "var(--color-muted)",
          fontSize: 13,
          textAlign: "center",
          border: "1px dashed var(--color-hairline)",
          borderRadius: 8,
          background: "var(--color-surface)",
        }}
      >
        No interval captures yet.
      </div>
    );
  }
  const rows = sessions.slice().sort((a, b) => b.capturedAt - a.capturedAt);
  const maxCells = Math.max(...rows.map((r) => r.cells.length));
  const cellW = 18;
  const cellH = 18;
  const gap = 2;
  const dateW = 92;
  const gutter = 12;
  const rowH = cellH + gap;
  const w = dateW + gutter + maxCells * (cellW + gap);
  const h = 22 + rows.length * rowH;

  return (
    <div
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        padding: "16px 18px",
        overflowX: "auto",
      }}
    >
      <div
        className="label-eyebrow"
        style={{ display: "flex", justifyContent: "space-between", paddingBottom: 10 }}
      >
        <span>Interval heatmap · last {rows.length} sessions</span>
        <span>filled = observed</span>
      </div>
      <svg
        width={w}
        height={h}
        role="img"
        aria-label="Interval recording heatmap"
        style={{ display: "block" }}
      >
        {Array.from({ length: maxCells }).map((_, i) => (
          <text
            key={i}
            x={dateW + gutter + i * (cellW + gap) + cellW / 2}
            y={12}
            fontSize={9}
            textAnchor="middle"
            fontFamily="var(--font-geist-mono, monospace)"
            fill="var(--color-muted)"
          >
            {i + 1}
          </text>
        ))}
        {rows.map((row, ri) => {
          const y0 = 22 + ri * rowH;
          const observed = row.cells.filter(Boolean).length;
          const pct = row.cells.length > 0 ? Math.round((observed / row.cells.length) * 100) : 0;
          return (
            <g key={ri}>
              <text
                x={0}
                y={y0 + 13}
                fontSize={11}
                fontFamily="var(--font-geist-mono, monospace)"
                fill="var(--color-muted)"
              >
                {new Date(row.capturedAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "2-digit",
                })}{" "}
                · {pct}%
              </text>
              {row.cells.map((on, ci) => (
                <rect
                  key={ci}
                  x={dateW + gutter + ci * (cellW + gap)}
                  y={y0}
                  width={cellW}
                  height={cellH}
                  rx={3}
                  fill={on ? "var(--color-data)" : "transparent"}
                  stroke="var(--color-hairline)"
                  strokeWidth={1}
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
