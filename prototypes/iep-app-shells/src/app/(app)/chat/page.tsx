import { Paperclip, Send, Smile, Pin, Search, Users, MessageSquare } from "lucide-react";
import { chatConversations, staff, type ChatConversation, type ChatMessage } from "@/lib/sample-data";
import { formatRelativeDate, formatTime } from "@/lib/format";

const familyDirectory: Record<string, { name: string; initials: string }> = {
  "fam-elena": { name: "Elena Rivera", initials: "ER" },
  "fam-mei": { name: "Mei Park", initials: "MP" },
};

function resolveAuthor(authorId: string) {
  const s = staff.find((p) => p.id === authorId);
  if (s) return { name: s.name, initials: s.initials, role: s.role };
  const f = familyDirectory[authorId];
  if (f) return { name: f.name, initials: f.initials, role: "Family" };
  return { name: authorId, initials: "??", role: "" };
}

export default function ChatPage() {
  const selected = chatConversations[0];
  return (
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 md:h-[calc(100vh-3.5rem)] md:grid-cols-[280px_1fr] lg:grid-cols-[320px_1fr]">
      <ConversationListPane conversations={chatConversations} selectedId={selected.id} />
      <ThreadPane conversation={selected} />
    </div>
  );
}

function ConversationListPane({
  conversations,
  selectedId,
}: {
  conversations: ChatConversation[];
  selectedId: string;
}) {
  return (
    <aside
      className="flex max-h-[40vh] flex-col md:max-h-none"
      style={{ borderRight: "1px solid var(--shell-hairline)", background: "#ffffff" }}
    >
      <div
        className="flex h-12 items-center gap-2 px-4"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <Search size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
        <input
          type="text"
          placeholder="Search conversations"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--shell-muted)]"
        />
      </div>
      <ul className="flex-1 overflow-y-auto">
        {conversations.map((c) => {
          const last = c.messages[c.messages.length - 1];
          const active = c.id === selectedId;
          const Icon =
            c.kind === "team" ? Users : c.kind === "broadcast" ? Pin : MessageSquare;
          return (
            <li
              key={c.id}
              className="cursor-pointer px-4 py-3"
              style={{
                background: active ? "#f4f4f7" : "transparent",
                borderBottom: "1px solid var(--shell-hairline)",
                borderLeft: active ? "2px solid var(--shell-accent)" : "2px solid transparent",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon
                    size={14}
                    strokeWidth={1.75}
                    style={{ color: "var(--shell-muted)" }}
                  />
                  <span
                    className="truncate text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {c.title}
                  </span>
                </div>
                <span
                  className="font-mono text-[11px] shrink-0"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {formatRelativeDate(c.lastActiveAt)}
                </span>
              </div>
              <div
                className="mt-1 truncate text-xs leading-relaxed"
                style={{ color: "var(--shell-muted)" }}
              >
                {last ? `${resolveAuthor(last.authorId).initials} — ${last.body}` : ""}
              </div>
              {c.unreadCount > 0 ? (
                <div className="mt-1.5">
                  <span
                    className="inline-flex rounded px-1.5 font-mono text-[10px] text-white"
                    style={{ background: "var(--shell-accent)" }}
                  >
                    {c.unreadCount} new
                  </span>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function ThreadPane({ conversation }: { conversation: ChatConversation }) {
  return (
    <section className="flex flex-col" style={{ borderTop: "1px solid var(--shell-hairline)" }}>
      <header
        className="flex h-12 items-center justify-between gap-3 px-4 md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div className="min-w-0">
          <div className="truncate text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            {conversation.title}
          </div>
          {conversation.subtitle ? (
            <div className="truncate text-xs" style={{ color: "var(--shell-muted)" }}>
              {conversation.subtitle}
            </div>
          ) : null}
        </div>
        <ParticipantStack ids={conversation.participantIds} />
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-5 md:px-6 md:py-6">
        <div className="mx-auto max-w-2xl">
          {conversation.messages.map((m, i) => {
            const prev = conversation.messages[i - 1];
            const sameAuthor = prev?.authorId === m.authorId;
            return <Bubble key={m.id} message={m} groupContinuation={sameAuthor} />;
          })}
        </div>
      </div>
      <Composer />
    </section>
  );
}

function Bubble({
  message,
  groupContinuation,
}: {
  message: ChatMessage;
  groupContinuation: boolean;
}) {
  const author = resolveAuthor(message.authorId);
  const isMe = message.authorId === "ar";
  return (
    <div className={`mb-3 flex gap-3 ${isMe ? "justify-end" : "justify-start"}`}>
      {!isMe ? (
        <div className="w-8 shrink-0">
          {!groupContinuation ? (
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium"
              style={{ background: "#e7e7ec", color: "var(--shell-ink)" }}
            >
              {author.initials}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className={`max-w-[80%] ${isMe ? "text-right" : ""}`}>
        {!groupContinuation ? (
          <div
            className="mb-1 text-[11px]"
            style={{ color: "var(--shell-muted)" }}
          >
            <span style={{ color: "var(--shell-ink)" }}>{author.name}</span>
            {author.role ? ` · ${author.role}` : ""}
            {" · "}
            {formatTime(message.sentAt)}
          </div>
        ) : null}
        <div
          className="inline-block rounded-md px-3 py-2 text-sm leading-relaxed"
          style={{
            background: isMe ? "var(--shell-accent)" : "#f4f4f7",
            color: isMe ? "#fff" : "var(--shell-ink)",
            borderTopLeftRadius: !isMe && groupContinuation ? 4 : undefined,
            borderTopRightRadius: isMe && groupContinuation ? 4 : undefined,
          }}
        >
          {message.body}
        </div>
        {message.readBy && message.readBy.length > 0 && isMe ? (
          <div className="mt-1 text-[10px]" style={{ color: "var(--shell-muted)" }}>
            Read by {message.readBy.length}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Composer() {
  return (
    <div
      className="px-4 py-3 md:px-6 md:py-4"
      style={{ borderTop: "1px solid var(--shell-hairline)" }}
    >
      <div
        className="rounded-lg border"
        style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
      >
        <textarea
          rows={2}
          placeholder="Reply to the team — Cmd+Enter to send"
          className="block w-full resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-[var(--shell-muted)]"
          style={{ color: "var(--shell-ink)" }}
        />
        <div
          className="flex items-center justify-between gap-2 px-2 py-2"
          style={{ borderTop: "1px solid var(--shell-hairline)" }}
        >
          <div className="flex gap-1">
            <button
              className="rounded p-1.5 hover:bg-[#f4f4f7]"
              style={{ color: "var(--shell-muted)" }}
              aria-label="Attach file"
            >
              <Paperclip size={14} strokeWidth={1.75} />
            </button>
            <button
              className="rounded p-1.5 hover:bg-[#f4f4f7]"
              style={{ color: "var(--shell-muted)" }}
              aria-label="Add emoji"
            >
              <Smile size={14} strokeWidth={1.75} />
            </button>
          </div>
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Send size={13} strokeWidth={2} />
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

function ParticipantStack({ ids }: { ids: string[] }) {
  return (
    <div className="flex -space-x-2">
      {ids.slice(0, 5).map((id) => {
        const author = resolveAuthor(id);
        return (
          <div
            key={id}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-medium ring-2 ring-white"
            style={{ background: "#e7e7ec", color: "var(--shell-ink)" }}
          >
            {author.initials}
          </div>
        );
      })}
      {ids.length > 5 ? (
        <div
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[10px] font-medium ring-2 ring-white"
          style={{ border: "1px solid var(--shell-hairline)", color: "var(--shell-muted)" }}
        >
          +{ids.length - 5}
        </div>
      ) : null}
    </div>
  );
}
