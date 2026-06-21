import { MoreHorizontal, Plus, MessageSquare, Paperclip, CalendarClock } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { tasks, columns, staff, type Task } from "@/lib/sample-data";
import { formatShortDay } from "@/lib/format";

export default function KanbanPage() {
  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      <PageHeader
        eyebrow="Tasks"
        title="Case-management board"
        description="The week's work, by stage. Drag is mocked — this is a motif demo, not a working board."
        actions={
          <div className="flex items-center gap-2">
            <FilterPill label="Mine" active />
            <FilterPill label="High priority" />
            <FilterPill label="This week" />
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              <Plus size={13} strokeWidth={2} />
              New task
            </button>
          </div>
        }
      />
      <div className="flex-1 overflow-x-auto overflow-y-hidden px-6 py-6">
        <div className="grid h-full min-w-fit grid-cols-4 gap-4">
          {columns.map((col) => {
            const items = tasks.filter((t) => t.column === col);
            return (
              <section
                key={col}
                className="flex h-full min-w-[280px] flex-col rounded-lg border bg-white"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <header
                  className="flex items-center justify-between gap-2 px-4 py-3"
                  style={{ borderBottom: "1px solid var(--shell-hairline)" }}
                >
                  <div className="flex items-center gap-2">
                    <ColumnDot column={col} />
                    <span
                      className="text-sm font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      {col}
                    </span>
                    <span
                      className="rounded px-1.5 font-mono text-[11px]"
                      style={{
                        background: "#f4f4f7",
                        color: "var(--shell-muted)",
                      }}
                    >
                      {items.length}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      className="rounded p-1 hover:bg-[#f4f4f7]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      <Plus size={14} strokeWidth={1.75} />
                    </button>
                    <button
                      className="rounded p-1 hover:bg-[#f4f4f7]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      <MoreHorizontal size={14} strokeWidth={1.75} />
                    </button>
                  </div>
                </header>
                <ul className="flex-1 space-y-2 overflow-y-auto p-3">
                  {items.map((task) => (
                    <TaskCard key={task.id} task={task} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ColumnDot({ column }: { column: Task["column"] }) {
  const colors: Record<Task["column"], string> = {
    Backlog: "#6b7280",
    "In progress": "#5e6ad2",
    "In review": "#b67623",
    Done: "#3a8e60",
  };
  return (
    <span
      aria-hidden
      className="h-2 w-2 rounded-full"
      style={{ background: colors[column] }}
    />
  );
}

function FilterPill({ label, active }: { label: string; active?: boolean }) {
  return (
    <button
      className="rounded-full border px-3 py-1 text-xs"
      style={{
        borderColor: active ? "var(--shell-accent)" : "var(--shell-hairline)",
        background: active ? "rgba(94, 106, 210, 0.08)" : "transparent",
        color: active ? "var(--shell-accent)" : "var(--shell-ink)",
      }}
    >
      {label}
    </button>
  );
}

function TaskCard({ task }: { task: Task }) {
  const assignee = staff.find((s) => s.id === task.assigneeId);
  const priorityColor = {
    High: "#c4564a",
    Medium: "#b67623",
    Low: "#6b7280",
  }[task.priority];
  return (
    <li
      className="rounded-md border bg-white p-3 transition-shadow hover:shadow-sm"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-center gap-1.5">
        {task.tags.map((t) => (
          <span
            key={t}
            className="rounded px-1.5 py-0.5 text-[10px]"
            style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
          >
            {t}
          </span>
        ))}
      </div>
      <h3
        className="mt-2 text-sm font-medium leading-snug"
        style={{ color: "var(--shell-ink)" }}
      >
        {task.title}
      </h3>
      <p
        className="mt-1 line-clamp-2 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {task.description}
      </p>
      <footer
        className="mt-3 flex items-center justify-between gap-2 pt-2"
        style={{ borderTop: "1px solid var(--shell-hairline)" }}
      >
        <div className="flex items-center gap-2">
          <div
            className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-medium"
            style={{ background: "#e7e7ec", color: "var(--shell-ink)" }}
            title={assignee?.name}
          >
            {assignee?.initials}
          </div>
          {task.due ? (
            <span
              className="inline-flex items-center gap-1 text-[11px]"
              style={{ color: "var(--shell-muted)" }}
            >
              <CalendarClock size={11} strokeWidth={1.75} />
              {formatShortDay(task.due)}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-[11px]" style={{ color: "var(--shell-muted)" }}>
          {task.comments > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <MessageSquare size={11} strokeWidth={1.75} />
              {task.comments}
            </span>
          ) : null}
          {task.attachments > 0 ? (
            <span className="inline-flex items-center gap-0.5">
              <Paperclip size={11} strokeWidth={1.75} />
              {task.attachments}
            </span>
          ) : null}
          <span
            aria-hidden
            className="ml-1 h-1.5 w-1.5 rounded-full"
            style={{ background: priorityColor }}
            title={`${task.priority} priority`}
          />
        </div>
      </footer>
    </li>
  );
}
