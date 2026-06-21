import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Timestamp } from "@/components/ui/timestamp";
import { SectionLabel } from "@/components/ui/section";

export type TimelineTone = "default" | "ok" | "info" | "warning" | "overdue";

const DOT: Record<TimelineTone, string> = {
  default: "bg-muted-foreground",
  ok: "bg-status-ok",
  info: "bg-status-info",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
};

export type TimelineEntry = {
  id: string;
  // Lead line — what happened. Often "{Actor} {action}".
  title: ReactNode;
  // Secondary line — object / detail.
  detail?: ReactNode;
  when: string;
  tone?: TimelineTone;
};

// Timeline — a vertical activity feed (audit events, revision history, service
// history). A hairline rail with tone dots; each entry is the same atomic row.
// Pass already-grouped entries; an optional `heading` renders a day divider.
export function Timeline({
  entries,
  heading,
  className,
}: {
  entries: TimelineEntry[];
  heading?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {heading ? (
        <SectionLabel className="mb-3">
          {heading}
        </SectionLabel>
      ) : null}
      <ol className="relative ml-1 border-l border-border">
        {entries.map((e) => (
          <li key={e.id} className="relative ml-5 pb-5 last:pb-0">
            <span
              aria-hidden
              className={cn(
                "absolute -left-[1.4rem] top-1 size-2.5 rounded-full ring-2 ring-background",
                DOT[e.tone ?? "default"],
              )}
            />
            <div className="flex items-baseline justify-between gap-3">
              <div className="text-body text-foreground">{e.title}</div>
              <Timestamp>{e.when}</Timestamp>
            </div>
            {e.detail ? (
              <div className="mt-0.5 text-label leading-relaxed text-muted-foreground">
                {e.detail}
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
