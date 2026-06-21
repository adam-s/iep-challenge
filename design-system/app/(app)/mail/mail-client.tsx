"use client";

import * as React from "react";
import {
  CornerDownRight,
  Forward,
  Inbox,
  Paperclip,
  Plus,
  Reply,
  ReplyAll,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Heading } from "@/components/ui/heading";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { PersonName } from "@/components/ui/person-name";
import { Timestamp } from "@/components/ui/timestamp";
import { EmptyState } from "@/components/ui/empty-state";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Row } from "@/components/ui/row";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { labelDot, mailThreads, type MailMessage, type MailThread } from "@/lib/sample/mail";
import { MessageComposer } from "./message-composer";
import { SectionLabel } from "@/components/ui/section";

// The interactive heart of /mail: a list + reader island holding READ-STATE in
// useState (seeded from the sample data). Opening a thread clears its unread in
// the same interaction — the dot disappears the moment the row is selected, and
// the Inbox count drops. Thread grouping (root + replies, stacked) lives here so
// the unread math and the rendering agree. The compose verbs open the
// multi-mode composer; they're gated on the viewer via `canMessage`.
export function MailClient({ canMessage }: { canMessage: boolean }) {
  const threads = React.useMemo(() => mailThreads(), []);

  // Read-state keyed by message id, seeded from each message's `unread` flag.
  const [readState, setReadState] = React.useState<Record<string, boolean>>(() => {
    const seed: Record<string, boolean> = {};
    for (const t of threads) for (const m of t.messages) seed[m.id] = !m.unread;
    return seed;
  });

  const [selectedRootId, setSelectedRootId] = React.useState<string>(threads[0]?.root.id ?? "");
  // On compact screens the reader rides in over the list on a Sheet (the
  // master-detail mobile pattern); this tracks whether it's open.
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const isCompact = useIsMobile();

  // A thread is unread if any message in it is unread. The list dot + the Inbox
  // count both read this.
  const threadUnread = React.useCallback(
    (t: MailThread) => t.messages.some((m) => !readState[m.id]),
    [readState],
  );
  const inboxUnread = threads.filter(threadUnread).length;

  // Mark-read-on-open: selecting a thread clears every message's unread in one
  // setState, so the pill disappears in the same interaction as the selection.
  function open(t: MailThread) {
    setSelectedRootId(t.root.id);
    setMobileOpen(true);
    setReadState((prev) => {
      if (t.messages.every((m) => prev[m.id])) return prev;
      const next = { ...prev };
      for (const m of t.messages) next[m.id] = true;
      return next;
    });
  }

  const selected = threads.find((t) => t.root.id === selectedRootId) ?? threads[0];

  return (
    <>
      {/* List pane */}
      <div className="flex min-h-0 min-w-0 flex-col overflow-y-auto border-r border-border">
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Inbox className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <span className="text-body font-medium text-foreground">Inbox</span>
            {inboxUnread > 0 ? (
              <Badge tone="accent" variant="outline" className="tabular-nums">
                {inboxUnread} unread
              </Badge>
            ) : null}
          </div>
          <Search className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        </div>
        <ul>
          {threads.map((t) => (
            <ThreadRow
              key={t.root.id}
              thread={t}
              active={t.root.id === selected?.root.id}
              unread={threadUnread(t)}
              onOpen={() => open(t)}
            />
          ))}
        </ul>
      </div>

      {/* Reader pane — inline on lg+ */}
      <div className="hidden min-h-0 min-w-0 flex-col overflow-y-auto lg:flex">
        {selected ? <ThreadReader thread={selected} canMessage={canMessage} /> : null}
      </div>

      {/* Reader — on compact screens it rides in over the list on a Sheet, the
          same master-detail pattern as DetailDrawer but driven by the island's
          selection state rather than the URL (selection lives in useState here). */}
      <Sheet open={isCompact && mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
        >
          <SheetTitle className="sr-only">{selected?.root.subject ?? "Message"}</SheetTitle>
          <div className="sticky top-0 z-10 flex h-12 shrink-0 items-center border-b border-border bg-card px-2">
            <BackButton onClick={() => setMobileOpen(false)} />
          </div>
          {selected ? <ThreadReader thread={selected} canMessage={canMessage} /> : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

// A list row for a thread: sender + subject + preview of the latest message,
// an unread dot when anything in the thread is unread, and a reply-count chip
// when the thread has replies.
function ThreadRow({
  thread,
  active,
  unread,
  onOpen,
}: {
  thread: MailThread;
  active: boolean;
  unread: boolean;
  onOpen: () => void;
}) {
  const latest = thread.messages[thread.messages.length - 1];
  const replyCount = thread.replies.length;
  return (
    <li>
      <Row
        active={active}
        onClick={onOpen}
        className="flex-col items-stretch gap-0 py-3"
      >
        <div className="flex items-center gap-2">
          {/* Unread dot — the accent marker; reserves its slot when read so the
              subject lines stay aligned. */}
          <span
            aria-hidden
            className={cn("size-2 shrink-0 rounded-full", unread ? "bg-primary" : "bg-transparent")}
          />
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-body text-foreground",
              unread && "font-semibold",
            )}
          >
            {thread.root.from.name}
          </span>
          {replyCount > 0 ? (
            <Badge variant="outline" className="shrink-0 tabular-nums text-muted-foreground">
              {replyCount + 1}
            </Badge>
          ) : null}
          <Timestamp>{latest.when}</Timestamp>
        </div>
        <div
          className={cn(
            "mt-0.5 truncate pl-4 text-body text-foreground",
            unread ? "font-medium" : "text-muted-foreground",
          )}
        >
          {thread.root.subject}
        </div>
        <div className="mt-0.5 truncate pl-4 text-label leading-relaxed text-muted-foreground">
          {replyCount > 0 ? `${latest.from.name}: ` : ""}
          {latest.preview}
        </div>
        {thread.root.labels.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1 pl-4">
            {thread.root.labels.map((l) => (
              <span
                key={l}
                className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-micro text-muted-foreground"
              >
                <span aria-hidden className={cn("size-1.5 rounded-full", labelDot[l])} />
                {l}
              </span>
            ))}
          </div>
        ) : null}
      </Row>
    </li>
  );
}

// The reader: the thread's root message, then each reply stacked beneath with a
// connecting hairline + indent so a reply chain reads as one conversation, not
// flat rows. The reply/forward verbs gate on the viewer.
function ThreadReader({ thread, canMessage }: { thread: MailThread; canMessage: boolean }) {
  const root = thread.root;
  return (
    <article>
      <div className="border-b border-border px-8 py-6">
        <Heading variant="section" as="h1">{root.subject}</Heading>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          <span>
            {thread.replies.length > 0
              ? `${thread.replies.length + 1} messages`
              : "1 message"}
          </span>
          {root.labels.map((l) => (
            <span key={l} className="inline-flex items-center gap-1">
              <span aria-hidden className={cn("size-1.5 rounded-full", labelDot[l])} />
              {l}
            </span>
          ))}
        </div>
      </div>

      <div className="px-8 py-6">
        <ol className="relative flex flex-col gap-4">
          {thread.messages.map((m, i) => (
            <MessageEntry
              key={m.id}
              message={m}
              isReply={i > 0}
              canMessage={canMessage}
              // The latest message carries the live reply/forward verbs.
              isLatest={i === thread.messages.length - 1}
            />
          ))}
        </ol>
      </div>
    </article>
  );
}

function MessageEntry({
  message,
  isReply,
  isLatest,
  canMessage,
}: {
  message: MailMessage;
  isReply: boolean;
  isLatest: boolean;
  canMessage: boolean;
}) {
  return (
    <li className={cn("relative", isReply && "pl-6")}>
      {/* The connecting hairline that runs down the indented reply rail. */}
      {isReply ? (
        <span
          aria-hidden
          className="absolute left-2 top-0 flex h-full items-start"
        >
          <CornerDownRight className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
        </span>
      ) : null}
      <div className={cn("rounded-lg", isReply && "border border-border bg-surface-sunk p-4")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <InitialsAvatar
              initials={message.from.initials}
              size={isReply ? "sm" : "md"}
              muted={!message.from.family}
            />
            <div className="leading-tight">
              <div className="text-body"><PersonName>{message.from.name}</PersonName></div>
              <div className="text-label text-muted-foreground">
                to {message.to.join(", ")} · <Timestamp variant="inline">{message.when}</Timestamp>
              </div>
            </div>
          </div>
          {/* Reply / Reply all / Forward — on the latest message, gated on the
              viewer. Family viewers (who hold plan.message) can reply but the
              composer enforces staff-only attachment visibility. */}
          {isLatest && canMessage ? (
            <div className="flex gap-2">
              <MessageComposer
                mode="reply"
                message={message}
                trigger={
                  <Button variant="outline" size="sm">
                    <Reply /> Reply
                  </Button>
                }
              />
              {message.to.length > 1 ? (
                <MessageComposer
                  mode="reply-all"
                  message={message}
                  trigger={
                    <Button variant="outline" size="sm">
                      <ReplyAll /> Reply all
                    </Button>
                  }
                />
              ) : null}
              <MessageComposer
                mode="forward"
                message={message}
                trigger={
                  <Button variant="outline" size="sm">
                    <Forward /> Forward
                  </Button>
                }
              />
            </div>
          ) : null}
        </div>

        <p className="mt-3 max-w-prose whitespace-pre-line text-body leading-relaxed text-foreground">
          {message.body}
        </p>

        {message.attachments?.length ? (
          <div className="mt-4 max-w-prose">
            <SectionLabel className="mb-2">
              Attachments
            </SectionLabel>
            <ul className="flex flex-col gap-2">
              {message.attachments.map((a) => (
                <li
                  key={a.name}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-body text-foreground"
                >
                  <span className="flex items-center gap-2">
                    <Paperclip className="size-3.5" strokeWidth={1.75} />
                    {a.name}
                  </span>
                  <span className="font-mono text-micro text-muted-foreground">{a.size}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </li>
  );
}

// The Compose button — a client trigger so the FormDialog is authored inside a
// "use client" boundary (server components can't inline a Radix trigger).
// Rendered in the sidebar by the server page when the viewer can message.
export function ComposeButton({ className }: { className?: string }) {
  return (
    <MessageComposer
      mode="compose"
      trigger={
        <Button className={className}>
          <Plus />
          Compose
        </Button>
      }
    />
  );
}

// A small empty-state used if the viewer can't message (shouldn't happen for the
// five personas, but keeps the surface honest).
export function NoComposeHint() {
  return (
    <EmptyState
      icon={Inbox}
      title="Read-only inbox"
      description="Your role can read messages but not compose new ones."
      className="m-3"
    />
  );
}
