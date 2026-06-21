"use client";

/**
 * GitHub-contribution-style capture calendar over the trailing N weeks.
 * Hand-rolled SVG. CR LiftEd uses a similar density viz for "is the
 * student getting captured at the expected cadence."
 */
export function CaptureCalendar({
  capturedAt,
  weeks = 16,
}: {
  capturedAt: number[];
  weeks?: number;
}) {
  const byDate = new Map<string, number>();
  for (const ms of capturedAt) {
    const d = new Date(ms);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    byDate.set(key, (byDate.get(key) ?? 0) + 1);
  }
  const maxN = Math.max(1, ...Array.from(byDate.values(), (v) => v));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow = (today.getDay() + 6) % 7;
  const endOfWeek = new Date(today);
  endOfWeek.setDate(endOfWeek.getDate() + (6 - dow));

  const cellSize = 14;
  const gap = 3;
  const cols = weeks;
  const rows = 7;
  const gutterLeft = 28;
  const gutterTop = 18;
  const w = gutterLeft + cols * (cellSize + gap) - gap;
  const h = gutterTop + rows * (cellSize + gap) - gap;

  type Cell = { col: number; row: number; date: string; n: number; inWindow: boolean };
  const cells: Cell[] = [];
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const offsetDays = (cols - 1 - col) * 7 + (6 - row);
      const d = new Date(endOfWeek);
      d.setDate(d.getDate() - offsetDays);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      cells.push({
        col,
        row,
        date: key,
        n: byDate.get(key) ?? 0,
        inWindow: d <= today,
      });
    }
  }

  const monthLabels: Array<{ col: number; label: string }> = [];
  let lastMonth = -1;
  for (let col = 0; col < cols; col++) {
    const first = cells.find((c) => c.col === col && c.row === 0);
    if (!first) continue;
    const month = new Date(first.date + "T00:00:00").getMonth();
    if (month !== lastMonth) {
      monthLabels.push({
        col,
        label: new Date(first.date + "T00:00:00").toLocaleString(undefined, {
          month: "short",
        }),
      });
      lastMonth = month;
    }
  }

  function cellFill(n: number, inWindow: boolean) {
    if (!inWindow) return "transparent";
    if (n === 0) return "var(--color-hairline)";
    const intensity = Math.min(1, n / maxN);
    return `color-mix(in srgb, var(--color-data) ${15 + intensity * 85}%, white)`;
  }

  return (
    <div
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        padding: "16px 18px",
      }}
    >
      <div className="label-eyebrow" style={{ paddingBottom: 10 }}>
        Capture calendar · last {weeks} weeks
      </div>
      <svg width={w} height={h} role="img" aria-label="Capture calendar" style={{ display: "block" }}>
        {[
          { row: 0, label: "Mon" },
          { row: 2, label: "Wed" },
          { row: 4, label: "Fri" },
        ].map(({ row, label }) => (
          <text
            key={label}
            x={0}
            y={gutterTop + (6 - row) * (cellSize + gap) + cellSize - 2}
            fontSize={10}
            fill="var(--color-muted)"
            fontFamily="var(--font-geist-sans, system-ui)"
          >
            {label}
          </text>
        ))}
        {monthLabels.map((m) => (
          <text
            key={`${m.col}-${m.label}`}
            x={gutterLeft + m.col * (cellSize + gap)}
            y={11}
            fontSize={10}
            fill="var(--color-muted)"
            fontFamily="var(--font-geist-sans, system-ui)"
          >
            {m.label}
          </text>
        ))}
        {cells.map((c) => (
          <rect
            key={`${c.col}-${c.row}`}
            x={gutterLeft + c.col * (cellSize + gap)}
            y={gutterTop + (6 - c.row) * (cellSize + gap)}
            width={cellSize}
            height={cellSize}
            rx={2}
            fill={cellFill(c.n, c.inWindow)}
          >
            <title>{`${c.date} — ${c.n} capture${c.n === 1 ? "" : "s"}`}</title>
          </rect>
        ))}
      </svg>
    </div>
  );
}
