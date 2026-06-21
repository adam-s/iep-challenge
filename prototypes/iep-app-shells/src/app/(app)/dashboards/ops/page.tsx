import Link from "next/link";
import { AlertTriangle, Clock, Inbox } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { students, tasks } from "@/lib/sample-data";
import { formatShortDay } from "@/lib/format";

export default function OpsPage() {
  const today = new Date("2026-05-14");
  const overdue = tasks
    .filter((t) => t.due && new Date(t.due) < today && t.column !== "Done")
    .sort((a, b) => (a.due! < b.due! ? -1 : 1));
  const dueSoon = students
    .filter((s) => s.nextDeadline)
    .sort((a, b) => (a.nextDeadline.date < b.nextDeadline.date ? -1 : 1))
    .slice(0, 6);

  return (
    <div>
      <PageHeader
        eyebrow="Dashboard · Operations"
        title="What needs to happen today."
        description="Dense table on the left, attention rail on the right. The rail is the corridor; the table is the room."
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
        <aside
          className="mb-6 rounded-md border px-4 py-2 text-[11px]"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "#fafafc",
            color: "var(--shell-muted)",
          }}
        >
          <span
            className="mr-2 inline-block rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em]"
            style={{ background: "#fdf6ec", color: "#8a6a2a" }}
          >
            Sample data
          </span>
          Past-due rows and the attention rail read sample arrays. The lift
          binds to <span className="font-mono">db/queries/compliance.ts</span>{" "}
          care-gap output plus{" "}
          <span className="font-mono">db/queries/ards.ts</span> upcoming
          meetings.
        </aside>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
          <section
            className="overflow-hidden rounded-lg border bg-white"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <header
              className="flex items-center justify-between gap-3 px-5 py-3"
              style={{ borderBottom: "1px solid var(--shell-hairline)" }}
            >
              <div>
                <h2 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                  Past due · open work
                </h2>
                <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
                  Sorted oldest first. Open the task to act.
                </p>
              </div>
              <span
                className="font-mono text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {overdue.length} items
              </span>
            </header>
            {overdue.length === 0 ? (
              <EmptyClean />
            ) : (
              <table className="w-full">
                <thead
                  className="text-left text-[10px] font-medium uppercase tracking-[0.12em]"
                  style={{ color: "var(--shell-muted)", background: "#fafafc" }}
                >
                  <tr>
                    <th className="px-5 py-2">Task</th>
                    <th className="px-3 py-2">Stage</th>
                    <th className="px-3 py-2 text-right">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {overdue.map((t) => (
                    <tr
                      key={t.id}
                      style={{ borderTop: "1px solid var(--shell-hairline)" }}
                    >
                      <td className="px-5 py-3">
                        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                          {t.title}
                        </div>
                        <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
                          {t.description}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs" style={{ color: "var(--shell-muted)" }}>
                        {t.column}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span
                          className="inline-flex items-center gap-1 font-mono text-xs"
                          style={{ color: "#c4564a" }}
                        >
                          <AlertTriangle size={11} strokeWidth={2} />
                          {t.due ? formatShortDay(t.due) : ""}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <aside>
            <h2
              className="mb-2 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Needs your eye
            </h2>
            <ul className="space-y-2">
              {dueSoon.map((s) => {
                const days = Math.round(
                  (new Date(s.nextDeadline.date).getTime() - today.getTime()) /
                    (1000 * 60 * 60 * 24),
                );
                const urgent = days <= 5;
                return (
                  <li
                    key={s.id}
                    className="rounded-md border p-3"
                    style={{
                      borderColor: urgent ? "#e6c4be" : "var(--shell-hairline)",
                      background: urgent ? "#fdf6f4" : "#ffffff",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/students/${s.id}`}
                        className="text-sm font-medium hover:underline"
                        style={{ color: "var(--shell-ink)" }}
                      >
                        {s.shortName}
                      </Link>
                      <span
                        className="inline-flex items-center gap-1 font-mono text-[11px]"
                        style={{ color: urgent ? "#c4564a" : "var(--shell-muted)" }}
                      >
                        <Clock size={10} strokeWidth={2} />
                        {days < 0 ? `${-days}d late` : `${days}d`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                      {s.nextDeadline.label}
                    </p>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}

function EmptyClean() {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div
        className="inline-flex h-10 w-10 items-center justify-center rounded-full"
        style={{ background: "rgba(58, 142, 96, 0.12)", color: "#1f6f44" }}
      >
        <Inbox size={18} strokeWidth={1.5} />
      </div>
      <div>
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Clean slate.
        </div>
        <p className="mt-1 max-w-xs text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          Nothing's past due. Use the corridor to plan ahead; we'll surface anything that drifts.
        </p>
      </div>
    </div>
  );
}
