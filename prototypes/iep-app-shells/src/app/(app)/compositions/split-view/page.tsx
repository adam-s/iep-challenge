import { students } from "@/lib/sample-data";
import { formatShortDay } from "@/lib/format";

export default function SplitView() {
  const selected = students[0];
  return (
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 md:h-[calc(100vh-3.5rem)] md:grid-cols-[280px_1fr] lg:grid-cols-[320px_1fr]">
      <aside
        className="flex flex-col"
        style={{ borderRight: "1px solid var(--shell-hairline)", background: "#ffffff" }}
      >
        <header className="px-5 py-4" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
          <div className="text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "var(--shell-muted)" }}>
            Caseload
          </div>
          <h2 className="mt-1 text-base font-semibold" style={{ color: "var(--shell-ink)" }}>
            Lincoln Elementary
          </h2>
        </header>
        <ul className="flex-1 overflow-y-auto">
          {students.map((s, i) => (
            <li
              key={s.id}
              className="cursor-pointer px-5 py-3"
              style={{
                background: i === 0 ? "#f4f4f7" : "transparent",
                borderLeft: i === 0 ? "2px solid var(--shell-accent)" : "2px solid transparent",
                borderBottom: "1px solid var(--shell-hairline)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>{s.shortName}</span>
                <span className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
                  {formatShortDay(s.nextDeadline.date)}
                </span>
              </div>
              <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>{s.nextDeadline.label}</div>
            </li>
          ))}
        </ul>
      </aside>
      <section className="overflow-y-auto px-10 py-10">
        <div className="text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "var(--shell-accent)" }}>
          Composition · Split view
        </div>
        <h1 className="mt-1 font-semibold tracking-tight" style={{ fontSize: 28, color: "var(--shell-ink)" }}>
          {selected.shortName}
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          Grade {selected.grade} · {selected.school}. {selected.planType}. The rail
          stays put — a corridor of names — while the room on the right changes.
        </p>
        <div
          className="mt-6 rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            {selected.nextDeadline.label}
          </div>
          <div className="mt-1 font-mono text-xs" style={{ color: "var(--shell-accent)" }}>
            {formatShortDay(selected.nextDeadline.date)}
          </div>
          <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            Pick a different row to see how the right-hand room reframes.
          </p>
        </div>
      </section>
    </div>
  );
}
