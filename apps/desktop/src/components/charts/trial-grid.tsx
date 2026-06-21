"use client";

/**
 * Small-multiple grid for trial-by-trial goals. One row per session,
 * 10 columns of +/-/NR cells colored. Hand-rolled SVG — visx is
 * overkill for a fixed grid.
 *
 * Visible patterns:
 *   - Order effects (column-aligned errors)
 *   - Recent improvement (more "+" on rightmost rows)
 *   - Refusal episodes (rows ending with NR)
 */
export function TrialGrid({
  sessions,
}: {
  sessions: Array<{
    capturedAt: number;
    trials: Array<{ response: "+" | "-" | "NR"; promptLevel?: string }>;
  }>;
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
        No trial-by-trial captures yet.
      </div>
    );
  }
  // Sort newest first so the eye reads recency from the top.
  const rows = sessions.slice().sort((a, b) => b.capturedAt - a.capturedAt);
  const maxTrials = Math.max(...rows.map((r) => r.trials.length));
  const cellW = 22;
  const cellH = 20;
  const gap = 2;
  const dateW = 92;
  const gutter = 12;
  const rowH = cellH + gap;
  const w = dateW + gutter + maxTrials * (cellW + gap);
  const h = 22 + rows.length * rowH;

  const fillFor = (r: "+" | "-" | "NR") => {
    if (r === "+") return "var(--color-data)";
    if (r === "-") return "var(--color-warn)";
    return "transparent";
  };
  const strokeFor = (r: "+" | "-" | "NR") => {
    if (r === "NR") return "var(--color-muted)";
    return "transparent";
  };
  const textFor = (r: "+" | "-" | "NR") => {
    if (r === "+") return "#ffffff";
    if (r === "-") return "#ffffff";
    return "var(--color-muted)";
  };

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
        <span>Trial grid · last {rows.length} sessions</span>
        <span>+ · − · NR</span>
      </div>
      <svg
        width={w}
        height={h}
        role="img"
        aria-label="Trial-by-trial grid"
        style={{ display: "block" }}
      >
        {/* column numbers */}
        {Array.from({ length: maxTrials }).map((_, i) => (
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
        {/* rows */}
        {rows.map((row, ri) => {
          const y0 = 22 + ri * rowH;
          const correct = row.trials.filter((t) => t.response === "+").length;
          const pct =
            row.trials.length > 0
              ? Math.round((correct / row.trials.length) * 100)
              : 0;
          return (
            <g key={ri}>
              <text
                x={0}
                y={y0 + 14}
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
              {row.trials.map((t, ti) => (
                <g key={ti}>
                  <rect
                    x={dateW + gutter + ti * (cellW + gap)}
                    y={y0}
                    width={cellW}
                    height={cellH}
                    rx={3}
                    fill={fillFor(t.response)}
                    stroke={strokeFor(t.response)}
                    strokeWidth={1}
                  />
                  <text
                    x={dateW + gutter + ti * (cellW + gap) + cellW / 2}
                    y={y0 + 14}
                    textAnchor="middle"
                    fontSize={11}
                    fontFamily="var(--font-geist-sans, system-ui)"
                    fontWeight={600}
                    fill={textFor(t.response)}
                  >
                    {t.response === "NR" ? "·" : t.response}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
