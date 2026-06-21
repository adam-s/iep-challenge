import Link from "next/link";

export default function WizardComposition() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)]">
      <div className="border-b" style={{ borderColor: "var(--shell-hairline)" }}>
        <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-4">
          <Link
            href="/compositions"
            className="text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            ← Compositions
          </Link>
        </div>
      </div>
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-5 py-8 md:grid-cols-[220px_1fr] md:gap-12 md:px-8 md:py-12">
        <aside>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Wizard
          </div>
          <h1
            className="mt-1 font-semibold tracking-tight"
            style={{ fontSize: 22, color: "var(--shell-ink)" }}
          >
            Re-evaluation
          </h1>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            Four rooms with a corridor. You can step back, but each room reads
            on its own.
          </p>
          <ol className="mt-6 space-y-3 border-l" style={{ borderColor: "var(--shell-hairline)" }}>
            {[
              { n: 1, label: "Existing data", state: "done" },
              { n: 2, label: "New assessments", state: "current" },
              { n: 3, label: "Team & timeline", state: "next" },
              { n: 4, label: "Review & route", state: "next" },
            ].map((s) => (
              <li
                key={s.n}
                className="flex items-center gap-3 pl-4"
                style={{
                  color:
                    s.state === "current"
                      ? "var(--shell-ink)"
                      : s.state === "done"
                        ? "var(--shell-muted)"
                        : "var(--shell-muted)",
                  marginLeft: -1,
                  borderLeft:
                    s.state === "current"
                      ? "2px solid var(--shell-accent)"
                      : "2px solid transparent",
                }}
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-mono"
                  style={{
                    background:
                      s.state === "done"
                        ? "var(--shell-accent)"
                        : s.state === "current"
                          ? "rgba(94,106,210,0.10)"
                          : "#f4f4f7",
                    color:
                      s.state === "done"
                        ? "#fff"
                        : s.state === "current"
                          ? "var(--shell-accent)"
                          : "var(--shell-muted)",
                  }}
                >
                  {s.n}
                </span>
                <span className="text-sm">{s.label}</span>
              </li>
            ))}
          </ol>
        </aside>
        <main>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            Step 2 of 4
          </div>
          <h2 className="mt-1 font-semibold tracking-tight" style={{ fontSize: 28, color: "var(--shell-ink)" }}>
            What new data do we need?
          </h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            The team can revise this list at the planning meeting. Tick what
            isn't already covered by existing reports.
          </p>
          <div className="mt-8 rounded-lg border bg-white p-5" style={{ borderColor: "var(--shell-hairline)" }}>
            <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>Areas to assess</div>
            <ul className="mt-3 space-y-2 text-sm" style={{ color: "var(--shell-ink)" }}>
              {[
                ["Cognitive", true],
                ["Academic", false],
                ["Speech and language", true],
                ["Social-emotional", false],
              ].map(([label, def]) => (
                <li key={label as string}>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" defaultChecked={def as boolean} />
                    {label}
                  </label>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-6 flex items-center justify-between">
            <button
              className="rounded-md border px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              ← Back
            </button>
            <button
              className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              Next: team & timeline →
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
