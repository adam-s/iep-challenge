// 4-cell digest strip for the persona Feed surfaces. Visually mirrors
// the cockpit's queue/page DigestStrip (4 cells, "Today" cell accented
// in indigo, "Watch" cell warned-muted when its count is non-zero).
//
// Cycle 79 fanned out the activity-feed pattern fast and the same
// DigestStrip + DigestCell pair landed verbatim on each of the five
// staff feed pages + a near-twin on /parent/feed. One source of truth
// keeps the visual rhyme in lockstep when the cockpit's accent palette
// shifts.
//
// Family vs. staff register. The cells carry their own labels +
// sub-copy so the family feed can pass softer text ("More than a month
// ago" instead of "Older than a month — keep an eye"). The accent
// behavior (indigo for "Today", warn-muted for non-zero "Watch") is
// register-invariant — the visual cues map onto recency, not voice.

export interface DigestCellSpec {
  /** Eyebrow text — the bucket name in the surface's voice register. */
  label: string;
  /** Numeric count for the bucket (already stringified by the caller). */
  count: string;
  /** Sub-copy beneath the number — calendar-bucket meaning, register-branched. */
  sub: string;
  /**
   * Intent flag — controls the cell's visual treatment.
   *
   * - `"accent"` — soft-indigo background, indigo eyebrow. The "Today"
   *   cell uses this so a fresh morning of activity catches the eye.
   * - `"warn"` — muted-warn background + eyebrow + number color. The
   *   "Watch" cell uses this when its count is non-zero, because old
   *   un-triaged activity is the kind of thing that quietly rots.
   * - `"muted"` — number color softened, no background tint. The
   *   "Watch" cell uses this when its count is zero so the cell reads as
   *   calm.
   * - undefined — neutral cell (white background, ink number).
   */
  intent?: "accent" | "warn" | "muted";
}

export function DigestStrip({ cells }: { cells: readonly DigestCellSpec[] }) {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
      aria-label="Activity volume"
    >
      <div className="grid grid-cols-2 md:grid-cols-4">
        {cells.map((cell) => (
          <DigestCell key={cell.label} cell={cell} />
        ))}
      </div>
    </section>
  );
}

function DigestCell({ cell }: { cell: DigestCellSpec }) {
  const accent = cell.intent === "accent";
  const warn = cell.intent === "warn";
  const muted = cell.intent === "muted";
  return (
    <div
      className="border-b border-r px-5 py-4 last:border-r-0 md:border-b-0"
      style={{
        borderColor: "var(--shell-hairline)",
        background: accent
          ? "#fafaff"
          : warn
            ? "var(--shell-tint-soon-bg)"
            : "#ffffff",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{
          color: accent
            ? "var(--shell-accent)"
            : warn
              ? "var(--shell-tint-soon-fg)"
              : "var(--shell-muted)",
        }}
      >
        {cell.label}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span
          className="font-mono text-2xl font-semibold tabular-nums"
          style={{
            color: muted
              ? "var(--shell-muted)"
              : warn
                ? "var(--shell-tint-soon-fg)"
                : "var(--shell-ink)",
          }}
        >
          {cell.count}
        </span>
      </div>
      <p
        className="mt-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {cell.sub}
      </p>
    </div>
  );
}
