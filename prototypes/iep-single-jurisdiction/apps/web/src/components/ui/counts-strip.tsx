// Counts strip — 4-cell digest grid. Each cell has an eyebrow label,
// a big mono numeric, and a small sub-text. First cell can be accented
// (indigo eyebrow on soft-indigo background); any cell can be warned
// (amber eyebrow + number) to flag a threshold being breached.

export interface CountCell {
  label: string;
  value: number | string;
  sub?: string;
  accent?: boolean;
  warn?: boolean;
}

export function CountsStrip({ cells }: { cells: CountCell[] }) {
  const cols =
    cells.length === 4 ? "md:grid-cols-4" : cells.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3";
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className={`grid grid-cols-2 ${cols}`}>
        {cells.map((c) => (
          <div
            key={c.label}
            className="border-b border-r px-5 py-4 last:border-r-0 md:border-b-0"
            style={{
              borderColor: "var(--shell-hairline)",
              background: c.accent ? "#fafaff" : "#ffffff",
            }}
          >
            <div
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{
                color: c.accent
                  ? "var(--shell-accent)"
                  : c.warn
                    ? "#7a5a17"
                    : "var(--shell-muted)",
              }}
            >
              {c.label}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className="font-mono text-2xl font-semibold tabular-nums"
                style={{ color: c.warn ? "#7a5a17" : "var(--shell-ink)" }}
              >
                {c.value}
              </span>
            </div>
            {c.sub ? (
              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: "var(--shell-muted)" }}
              >
                {c.sub}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
