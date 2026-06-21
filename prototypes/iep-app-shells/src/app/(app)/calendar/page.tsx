import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { events, eventKindStyle } from "@/lib/sample-data";

// May 2026 — the prototype's "now". Sunday-led week.
const MONTH = 4; // zero-indexed; 4 = May
const YEAR = 2026;
const TODAY = "2026-05-14";

export default function CalendarPage() {
  const first = new Date(YEAR, MONTH, 1);
  const startWeekday = first.getDay(); // 0 = Sun
  const daysInMonth = new Date(YEAR, MONTH + 1, 0).getDate();

  // Build the 6-row grid (sometimes 5; safer to render 6).
  const cells: { date: string; inMonth: boolean }[] = [];
  // Leading days from previous month
  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = new Date(YEAR, MONTH, -i);
    cells.push({ date: iso(d), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: iso(new Date(YEAR, MONTH, d)), inMonth: true });
  }
  while (cells.length % 7 !== 0 || cells.length < 35) {
    const last = cells[cells.length - 1];
    const next = new Date(last.date);
    next.setDate(next.getDate() + 1);
    cells.push({ date: iso(next), inMonth: next.getMonth() === MONTH });
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <PageHeader
        eyebrow="Calendar"
        title="May 2026"
        description="Meetings, deadlines, and observations on a single canvas. Color is a hint, not the signal — the label carries the meaning."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-md border"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <button className="px-2 py-1" style={{ color: "var(--shell-muted)" }}>
                <ChevronLeft size={14} strokeWidth={1.75} />
              </button>
              <button
                className="px-3 py-1 text-xs font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                Today
              </button>
              <button className="px-2 py-1" style={{ color: "var(--shell-muted)" }}>
                <ChevronRight size={14} strokeWidth={1.75} />
              </button>
            </div>
            <ViewToggle current="Month" />
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              <Plus size={13} strokeWidth={2} />
              <span className="hidden sm:inline">New event</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        }
      />
      <div className="flex-1 overflow-hidden px-3 pb-5 md:px-6 md:pb-6">
        <div
          className="grid h-full min-w-0 grid-cols-7 overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div
              key={d}
              className="px-1 py-2 text-center text-[10px] font-medium uppercase tracking-[0.12em] md:px-3 md:text-left"
              style={{
                color: "var(--shell-muted)",
                borderBottom: "1px solid var(--shell-hairline)",
                background: "#fafafc",
              }}
            >
              <span className="hidden sm:inline">{d}</span>
              <span className="sm:hidden">{d[0]}</span>
            </div>
          ))}
          {cells.map((cell, idx) => {
            const dayEvents = events.filter((e) => e.date === cell.date);
            const isToday = cell.date === TODAY;
            return (
              <div
                key={cell.date + idx}
                className="min-h-[68px] p-1 md:min-h-[110px] md:p-2"
                style={{
                  borderRight:
                    (idx + 1) % 7 !== 0 ? "1px solid var(--shell-hairline)" : "none",
                  borderBottom:
                    idx < cells.length - 7 ? "1px solid var(--shell-hairline)" : "none",
                  background: cell.inMonth ? "#ffffff" : "#fafafc",
                }}
              >
                <div className="mb-1 flex items-baseline justify-between">
                  <span
                    className={`font-mono text-[11px] ${isToday ? "rounded-full px-1.5 text-white" : ""}`}
                    style={{
                      color: !cell.inMonth
                        ? "var(--shell-muted)"
                        : isToday
                          ? "#fff"
                          : "var(--shell-ink)",
                      background: isToday ? "var(--shell-accent)" : "transparent",
                    }}
                  >
                    {new Date(cell.date).getDate()}
                  </span>
                </div>
                <ul className="space-y-1">
                  {dayEvents.slice(0, 3).map((e) => {
                    const style = eventKindStyle[e.kind];
                    return (
                      <li
                        key={e.id}
                        className="flex items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-[11px]"
                        style={{
                          background: `${style.dot}14`,
                          color: "var(--shell-ink)",
                        }}
                        title={e.title}
                      >
                        <span
                          aria-hidden
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: style.dot }}
                        />
                        <span className="truncate">
                          {e.start ? <span className="font-mono">{e.start} </span> : null}
                          {e.title}
                        </span>
                      </li>
                    );
                  })}
                  {dayEvents.length > 3 ? (
                    <li
                      className="px-1.5 text-[11px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      +{dayEvents.length - 3} more
                    </li>
                  ) : null}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ViewToggle({ current }: { current: string }) {
  return (
    <div
      className="inline-flex rounded-md border text-xs"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      {["Month", "Week", "Agenda"].map((v) => (
        <button
          key={v}
          className="px-3 py-1.5"
          style={{
            background: v === current ? "#f4f4f7" : "transparent",
            color: v === current ? "var(--shell-ink)" : "var(--shell-muted)",
            fontWeight: v === current ? 500 : 400,
          }}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
