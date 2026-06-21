import * as React from "react";
import { cn } from "../lib/cn";
import { CountdownChip } from "./CountdownChip";
import type { UpcomingItem } from "./types";

// UpcomingStrip — "Upcoming · this week" deadlines surface that
// complements the existing DeadlineTriageStrip cockpit.
//
// Lifted from prototypes/iep-messaging/src/components/feed/UpcomingStrip.tsx.
// The two surfaces serve different rhythms: DeadlineTriageStrip is a
// cockpit grid (per-OBL overdue counts, click-through queues), while
// UpcomingStrip is a chronological week-view that sits in the messaging
// inbox right rail.

export interface UpcomingStripProps {
  items: UpcomingItem[];
  /** Optional override for the section heading. */
  heading?: string;
  className?: string;
}

export function UpcomingStrip({
  items,
  heading = "Upcoming · this week",
  className,
}: UpcomingStripProps) {
  return (
    <section
      data-upcoming-strip=""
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
      {items.length === 0 ? (
        <p className="px-4 py-3 text-label text-fg-muted">
          Nothing scheduled for this week.
        </p>
      ) : (
        <ul className="divide-y divide-border-hairline">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn(
                "flex items-center gap-3 px-4 py-2 text-body",
                item.schoolDaysOut <= 1 && "bg-status-overdue-surface/40",
                item.schoolDaysOut >= 5 && "text-fg-muted",
              )}
            >
              <span className="w-12 shrink-0 font-mono text-label uppercase tracking-wider text-fg-muted">
                {item.weekday} {item.dateLabel}
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium text-fg-default">{item.title}</span>
                <span className="text-fg-muted"> · </span>
                <span className="text-fg-default">{item.student.displayName}</span>
              </span>
              <CountdownChip schoolDaysOut={item.schoolDaysOut} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
