import * as React from "react";
import { cn } from "../lib/cn";
import type { ActivityEntry } from "./types";

// RecentActivity — narrated activity tail card that sits below the
// action-needed feed. Lists recent verb lines ("Yvette acknowledged
// Riley's placement-change PWN") with a relative-time stamp.
//
// Lifted from prototypes/iep-messaging/src/components/feed/RecentActivity.tsx.

export interface RecentActivityProps {
  entries: ActivityEntry[];
  /** Optional override for the section heading. */
  heading?: string;
  className?: string;
}

export function RecentActivity({
  entries,
  heading = "Recent activity on your panel",
  className,
}: RecentActivityProps) {
  return (
    <section
      data-recent-activity=""
      className={cn(
        "rounded-lg border border-border-hairline bg-bg-surface",
        className,
      )}
    >
      <header className="border-b border-border-hairline px-4 py-2.5">
        <h2 className="text-micro font-semibold uppercase tracking-wider text-fg-muted">
          {heading}
        </h2>
      </header>
      {entries.length === 0 ? (
        <p className="px-4 py-3 text-label text-fg-muted">
          Nothing recent — the panel is quiet.
        </p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {entries.map((e) => (
            <li
              key={e.id}
              className="flex items-center gap-3 px-4 py-2 text-body"
            >
              <span aria-hidden className="text-fg-subtle">
                ·
              </span>
              <span className="min-w-0 flex-1 truncate text-fg-default">
                {e.verbLine}
              </span>
              <span className="shrink-0 font-mono text-label text-fg-muted">
                {e.ago}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
