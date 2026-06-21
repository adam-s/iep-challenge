import * as React from "react";
import { cn } from "../lib/cn";
import { AudiencePill } from "./AudiencePill";
import type { PinnedThread } from "./types";

// PinnedConversations — opt-in pinned-threads card. Per the messaging
// spec §2.2 pinning is user-state stored on thread_participants (or a
// new thread_pins table); this card renders the resolved set.
//
// Lifted from prototypes/iep-messaging/src/components/feed/PinnedConversations.tsx.

export interface PinnedConversationsProps {
  pinned: PinnedThread[];
  /** Optional override for the section heading. */
  heading?: string;
  className?: string;
}

export function PinnedConversations({
  pinned,
  heading = "Active conversations",
  className,
}: PinnedConversationsProps) {
  return (
    <section
      data-pinned-conversations=""
      className={cn(
        "rounded-lg border border-border-hairline bg-bg-surface",
        className,
      )}
    >
      <header className="border-b border-border-hairline px-4 py-2.5">
        <h2 className="text-micro font-semibold uppercase tracking-wider text-fg-muted">
          {heading}{" "}
          <span className="font-normal normal-case text-fg-subtle">
            (pinned)
          </span>
        </h2>
      </header>
      {pinned.length === 0 ? (
        <p className="px-4 py-3 text-label text-fg-muted">
          No pinned conversations. Pin a thread to keep it visible here.
        </p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {pinned.map((t) => (
            <li
              key={t.id}
              className="flex items-center gap-3 px-4 py-2.5 text-body"
            >
              <span className="min-w-0 flex-1 truncate font-medium text-fg-default">
                {t.subject}
              </span>
              <span className="shrink-0 font-mono text-label text-fg-muted">
                {t.messageCount} msgs · {t.participantCount} ppl
              </span>
              <AudiencePill audience={t.audience} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
