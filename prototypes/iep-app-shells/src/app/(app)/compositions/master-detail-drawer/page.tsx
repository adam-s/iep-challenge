import { X } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { tasks, staff } from "@/lib/sample-data";
import { formatShortDay } from "@/lib/format";

export default function MasterDetailDrawerComposition() {
  const opened = tasks[0];
  return (
    <div className="relative">
      <PageHeader
        eyebrow="Composition · Master / detail drawer"
        title="A row opens a drawer, not a page."
        description="Keep the table in view. Open the work next to it, not on top of it."
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-10">
        <div className="overflow-hidden rounded-lg border bg-white" style={{ borderColor: "var(--shell-hairline)" }}>
          <table className="w-full">
            <thead className="text-left text-[10px] font-medium uppercase tracking-[0.12em]" style={{ color: "var(--shell-muted)", background: "#fafafc" }}>
              <tr>
                <th className="px-4 py-2">Task</th>
                <th className="px-4 py-2">Stage</th>
                <th className="px-4 py-2 text-right">Due</th>
              </tr>
            </thead>
            <tbody>
              {tasks.slice(0, 5).map((t, i) => (
                <tr
                  key={t.id}
                  style={{
                    borderTop: "1px solid var(--shell-hairline)",
                    background: i === 0 ? "#f4f4f7" : "transparent",
                  }}
                >
                  <td className="px-4 py-3 text-sm" style={{ color: "var(--shell-ink)" }}>{t.title}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: "var(--shell-muted)" }}>{t.column}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs" style={{ color: "var(--shell-muted)" }}>
                    {t.due ? formatShortDay(t.due) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <aside
        className="fixed right-0 top-14 h-[calc(100vh-3.5rem)] w-[420px] overflow-y-auto border-l bg-white shadow-md"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <header className="flex items-center justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "var(--shell-muted)" }}>
              Task
            </div>
            <div className="mt-0.5 text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
              {opened.title}
            </div>
          </div>
          <X size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
        </header>
        <div className="space-y-4 px-5 py-5 text-sm">
          <p style={{ color: "var(--shell-ink)" }}>{opened.description}</p>
          <div className="grid grid-cols-2 gap-3 rounded-md border p-3 text-xs" style={{ borderColor: "var(--shell-hairline)" }}>
            <div>
              <div style={{ color: "var(--shell-muted)" }}>Assignee</div>
              <div style={{ color: "var(--shell-ink)" }}>
                {staff.find((s) => s.id === opened.assigneeId)?.name}
              </div>
            </div>
            <div>
              <div style={{ color: "var(--shell-muted)" }}>Due</div>
              <div className="font-mono" style={{ color: "var(--shell-ink)" }}>
                {opened.due ? formatShortDay(opened.due) : "—"}
              </div>
            </div>
            <div>
              <div style={{ color: "var(--shell-muted)" }}>Priority</div>
              <div style={{ color: "var(--shell-ink)" }}>{opened.priority}</div>
            </div>
            <div>
              <div style={{ color: "var(--shell-muted)" }}>Stage</div>
              <div style={{ color: "var(--shell-ink)" }}>{opened.column}</div>
            </div>
          </div>
          <button
            className="block w-full rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Open full task
          </button>
        </div>
      </aside>
    </div>
  );
}
