"use client";

import * as React from "react";
import {
  MessageSquare,
  Paperclip,
  Pin,
  Search,
  Send,
  Smile,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PersonName } from "@/components/ui/person-name";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Timestamp } from "@/components/ui/timestamp";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Row } from "@/components/ui/row";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import {
  chatConversations,
  type ChatConversation,
  type ChatMessage,
} from "@/lib/sample/chat";

const kindIcon: Record<ChatConversation["kind"], LucideIcon> = {
  team: Users,
  broadcast: Pin,
  dm: MessageSquare,
};

// /chat's interactive island. Mirrors /mail's read-state model: each
// conversation carries an unread count, the list shows an unread pill, and
// opening a conversation clears it in the same interaction (mark-read-on-open).
// A header chip shows the total unread across conversations. The conversation
// view (bubbles + composer) already existed; it moves here so the island can
// own selection + read-state.
export function ChatClient({ canMessage }: { canMessage: boolean }) {
  const conversations = chatConversations;

  // Read-state = remaining unread count per conversation, seeded from the data.
  const [unread, setUnread] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(conversations.map((c) => [c.id, c.unreadCount])),
  );
  const [selectedId, setSelectedId] = React.useState<string>(conversations[0]?.id ?? "");
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const isCompact = useIsMobile();

  const totalUnread = Object.values(unread).reduce((n, c) => n + c, 0);

  // Opening a conversation zeroes its unread (mark-read-on-open) and the list
  // pill disappears immediately.
  function open(c: ChatConversation) {
    setSelectedId(c.id);
    setMobileOpen(true);
    setUnread((prev) => (prev[c.id] === 0 ? prev : { ...prev, [c.id]: 0 }));
  }

  const selected = conversations.find((c) => c.id === selectedId) ?? conversations[0];

  return (
    <>
      {/* Conversation list */}
      <div className="flex min-h-0 min-w-0 flex-col overflow-hidden border-r border-border bg-card">
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-body font-medium text-foreground">Messages</span>
            {totalUnread > 0 ? (
              <Badge tone="accent" variant="outline" className="tabular-nums">
                {totalUnread} unread
              </Badge>
            ) : null}
          </div>
          <Search className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        </div>
        <ul className="flex-1 overflow-y-auto">
          {conversations.map((c) => (
            <ConversationRow
              key={c.id}
              conversation={c}
              active={c.id === selected?.id}
              unread={unread[c.id] ?? 0}
              onOpen={() => open(c)}
            />
          ))}
        </ul>
      </div>

      {/* Conversation — inline on lg+ */}
      <div className="hidden min-h-0 min-w-0 overflow-hidden lg:flex">
        {selected ? <ChatThread conversation={selected} canMessage={canMessage} /> : null}
      </div>

      {/* Conversation — Sheet on compact screens, driven by selection state. */}
      <Sheet open={isCompact && mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetTitle className="sr-only">{selected?.title ?? "Conversation"}</SheetTitle>
          <div className="sticky top-0 z-10 flex h-12 shrink-0 items-center border-b border-border bg-card px-2">
            <BackButton onClick={() => setMobileOpen(false)} />
          </div>
          {selected ? <ChatThread conversation={selected} canMessage={canMessage} /> : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function ConversationRow({
  conversation,
  active,
  unread,
  onOpen,
}: {
  conversation: ChatConversation;
  active: boolean;
  unread: number;
  onOpen: () => void;
}) {
  const last = conversation.messages[conversation.messages.length - 1];
  const Icon = kindIcon[conversation.kind];
  return (
    <li>
      <Row active={active} onClick={onOpen} className="flex-col items-stretch gap-0 py-3">
        <div className="flex items-center gap-2">
          <Icon className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-body text-foreground",
              unread > 0 && "font-semibold",
            )}
          >
            {conversation.title}
          </span>
          <Timestamp>{conversation.when}</Timestamp>
        </div>
        <div className="mt-1 flex items-center gap-2 pl-4">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-label leading-relaxed",
              unread > 0 ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {last ? `${last.author.initials} — ${last.body}` : ""}
          </span>
          {unread > 0 ? (
            <Badge tone="accent" variant="outline" className="shrink-0 tabular-nums">
              {unread}
            </Badge>
          ) : null}
        </div>
      </Row>
    </li>
  );
}

function ChatThread({
  conversation,
  canMessage,
}: {
  conversation: ChatConversation;
  canMessage: boolean;
}) {
  // A broadcast channel is read-only; only the coordinator posts.
  const readOnly = conversation.kind === "broadcast" || !canMessage;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-6">
        <div className="min-w-0">
          <div className="truncate text-body font-medium text-foreground">{conversation.title}</div>
          {conversation.subtitle ? (
            <div className="truncate text-label text-muted-foreground">{conversation.subtitle}</div>
          ) : null}
        </div>
        <ParticipantStack participants={conversation.participants} />
      </header>
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-3xl">
          {conversation.messages.map((m, i) => (
            <Bubble
              key={m.id}
              message={m}
              continuation={conversation.messages[i - 1]?.author.initials === m.author.initials}
            />
          ))}
        </div>
      </div>
      <Composer readOnly={readOnly} />
    </div>
  );
}

function Bubble({ message, continuation }: { message: ChatMessage; continuation: boolean }) {
  const isMe = message.isMe;
  return (
    <div className={cn("mb-3 flex gap-3", isMe ? "justify-end" : "justify-start")}>
      {!isMe ? (
        <div className="w-8 shrink-0">
          {!continuation ? (
            <InitialsAvatar initials={message.author.initials} size="sm" muted />
          ) : null}
        </div>
      ) : null}
      <div className={cn("max-w-[80%]", isMe && "text-right")}>
        {!continuation ? (
          <div className="mb-1 text-micro text-muted-foreground">
            <PersonName>{message.author.name}</PersonName>
            {message.author.role ? ` · ${message.author.role}` : ""} ·{" "}
            <Timestamp variant="inline">{message.when}</Timestamp>
          </div>
        ) : null}
        <div
          className={cn(
            "inline-block rounded-md px-3 py-2 text-left text-body leading-relaxed",
            isMe ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
          )}
        >
          {message.body}
        </div>
        {isMe && message.readByCount ? (
          <div className="mt-1 text-micro text-muted-foreground">Read by {message.readByCount}</div>
        ) : null}
      </div>
    </div>
  );
}

function Composer({ readOnly }: { readOnly: boolean }) {
  if (readOnly) {
    return (
      <div className="shrink-0 border-t border-border px-6 py-4">
        <div className="max-w-3xl rounded-lg border border-dashed border-border px-3 py-3 text-label text-muted-foreground">
          This channel is read-only.
        </div>
      </div>
    );
  }
  return (
    <div className="shrink-0 border-t border-border px-6 py-4">
      <div className="max-w-3xl overflow-hidden rounded-lg border border-border bg-card">
        <textarea
          rows={2}
          aria-label="Reply to the conversation"
          placeholder="Reply to the team — Cmd+Enter to send"
          className="block w-full resize-none bg-transparent px-3 py-2 text-body text-foreground outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-2">
          <div className="flex gap-1">
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Attach file">
              <Paperclip className="size-3.5" strokeWidth={1.75} />
            </Button>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Add emoji">
              <Smile className="size-3.5" strokeWidth={1.75} />
            </Button>
          </div>
          <Button size="sm">
            <Send />
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}

function ParticipantStack({ participants }: { participants: string[] }) {
  return (
    <div className="flex -space-x-1">
      {participants.slice(0, 5).map((p) => (
        <InitialsAvatar key={p} initials={p} size="xs" muted className="ring-2 ring-card" />
      ))}
      {participants.length > 5 ? (
        <span className="flex size-6 items-center justify-center rounded-full border border-border bg-card text-micro font-medium text-muted-foreground ring-2 ring-card">
          +{participants.length - 5}
        </span>
      ) : null}
    </div>
  );
}
