import {
  Inbox,
  Star,
  Send,
  FileEdit,
  Trash2,
  Archive,
  Paperclip,
  Reply,
  Forward,
  Search,
  Plus,
} from "lucide-react";
import {
  mailFolders,
  mailLabels,
  mailMessages,
  type MailFolder,
} from "@/lib/sample-data";
import { formatRelativeDate, formatDate } from "@/lib/format";

const folderIcon: Record<MailFolder, typeof Inbox> = {
  Inbox,
  Starred: Star,
  Sent: Send,
  Drafts: FileEdit,
  Trash: Trash2,
  Archived: Archive,
};

export default function MailPage() {
  const selectedId = mailMessages[0].id;
  const messages = mailMessages.filter((m) => m.folder === "Inbox");
  const selected = mailMessages.find((m) => m.id === selectedId);

  return (
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 md:h-[calc(100vh-3.5rem)] md:grid-cols-[minmax(0,360px)_1fr] lg:grid-cols-[200px_minmax(0,340px)_1fr] xl:grid-cols-[220px_360px_1fr]">
      {/* Folder rail — hidden until lg (squeezes the reading pane on tablet) */}
      <aside
        className="hidden lg:flex lg:flex-col lg:overflow-y-auto px-3 py-4"
        style={{
          borderRight: "1px solid var(--shell-hairline)",
          background: "#ffffff",
        }}
      >
        <button
          className="mb-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          <Plus size={14} strokeWidth={2} />
          Compose
        </button>
        <div
          className="mb-2 px-2 text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Folders
        </div>
        <ul className="mb-5 flex flex-col gap-px">
          {mailFolders.map((f) => {
            const Icon = folderIcon[f.name];
            const active = f.name === "Inbox";
            return (
              <li key={f.name}>
                <button
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[#f4f4f7]"
                  style={{
                    color: "var(--shell-ink)",
                    background: active ? "#f4f4f7" : "transparent",
                  }}
                >
                  <span className="flex items-center gap-2">
                    <Icon size={14} strokeWidth={1.75} />
                    {f.name}
                  </span>
                  {f.count > 0 ? (
                    <span
                      className="rounded px-1.5 font-mono text-[11px]"
                      style={{
                        background: active ? "var(--shell-accent)" : "#e7e7ec",
                        color: active ? "#fff" : "var(--shell-muted)",
                      }}
                    >
                      {f.count}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
        <div
          className="mb-2 px-2 text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Labels
        </div>
        <ul className="flex flex-col gap-px">
          {mailLabels.map((l) => (
            <li key={l}>
              <button
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[#f4f4f7]"
                style={{ color: "var(--shell-ink)" }}
              >
                <span
                  aria-hidden
                  className="h-2 w-2 rounded-full"
                  style={{ background: labelDot(l) }}
                />
                {l}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Message list */}
      <section
        className="md:overflow-y-auto"
        style={{ borderRight: "1px solid var(--shell-hairline)" }}
      >
        <div
          className="flex h-12 items-center gap-2 px-4"
          style={{ borderBottom: "1px solid var(--shell-hairline)" }}
        >
          <Search size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
          <input
            type="text"
            placeholder="Filter inbox"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--shell-muted)]"
          />
        </div>
        <ul>
          {messages.map((m) => {
            const active = m.id === selectedId;
            return (
              <li
                key={m.id}
                className="cursor-pointer px-4 py-3"
                style={{
                  background: active ? "#f4f4f7" : "transparent",
                  borderBottom: "1px solid var(--shell-hairline)",
                  borderLeft: active ? "2px solid var(--shell-accent)" : "2px solid transparent",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="truncate text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {m.from.name}
                  </span>
                  <span
                    className="font-mono text-[11px] shrink-0"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {formatRelativeDate(m.date)}
                  </span>
                </div>
                <div
                  className={`mt-0.5 truncate text-sm ${m.unread ? "font-medium" : ""}`}
                  style={{ color: "var(--shell-ink)" }}
                >
                  {m.subject}
                </div>
                <div
                  className="mt-0.5 truncate text-xs leading-relaxed"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {m.preview}
                </div>
                {m.labels.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {m.labels.map((l) => (
                      <span
                        key={l}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px]"
                        style={{
                          background: "#f4f4f7",
                          color: "var(--shell-muted)",
                        }}
                      >
                        <span
                          aria-hidden
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: labelDot(l) }}
                        />
                        {l}
                      </span>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Reading pane — stacks below the list on mobile */}
      <section className="md:overflow-y-auto" style={{ borderTop: "1px solid var(--shell-hairline)" }}>
        {selected ? (
          <article>
            <div className="px-5 py-5 md:px-8 md:py-6" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
              <h1
                className="font-semibold tracking-tight"
                style={{ fontSize: 22, color: "var(--shell-ink)" }}
              >
                {selected.subject}
              </h1>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 md:flex-nowrap md:gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium"
                    style={{ background: "#e7e7ec", color: "var(--shell-ink)" }}
                  >
                    {selected.from.initials}
                  </div>
                  <div>
                    <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                      {selected.from.name}
                    </div>
                    <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
                      to {selected.to.join(", ")} · {formatDate(selected.date)}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm"
                    style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
                  >
                    <Reply size={14} strokeWidth={1.75} /> Reply
                  </button>
                  <button
                    className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm"
                    style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
                  >
                    <Forward size={14} strokeWidth={1.75} /> Forward
                  </button>
                </div>
              </div>
            </div>
            <div className="px-5 py-5 md:px-8 md:py-6">
              <p className="text-base leading-relaxed" style={{ color: "var(--shell-ink)" }}>
                {selected.body}
              </p>
              {selected.attachments && selected.attachments.length > 0 ? (
                <div className="mt-6">
                  <div
                    className="mb-2 text-[10px] font-medium uppercase tracking-[0.14em]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    Attachments
                  </div>
                  <ul className="flex flex-col gap-2">
                    {selected.attachments.map((a) => (
                      <li
                        key={a.name}
                        className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                        style={{
                          borderColor: "var(--shell-hairline)",
                          color: "var(--shell-ink)",
                        }}
                      >
                        <span className="flex items-center gap-2">
                          <Paperclip size={14} strokeWidth={1.75} />
                          {a.name}
                        </span>
                        <span
                          className="font-mono text-[11px]"
                          style={{ color: "var(--shell-muted)" }}
                        >
                          {a.size}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </article>
        ) : null}
      </section>
    </div>
  );
}

function labelDot(label: string): string {
  switch (label) {
    case "Families":
      return "#5e6ad2";
    case "Teachers":
      return "#3a8e60";
    case "District":
      return "#b67623";
    case "Compliance":
      return "#c4564a";
    case "Re-evaluations":
      return "#6b7280";
    default:
      return "#6b7280";
  }
}
