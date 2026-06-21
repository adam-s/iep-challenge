import type { ReactNode } from "react";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PersonName } from "@/components/ui/person-name";
import { SectionLabel } from "@/components/ui/section";
import { Timestamp } from "@/components/ui/timestamp";
import { cn } from "@/lib/utils";

// The audit-event tone set — mirrors the Timeline/Badge status palette so a feed
// row reads in the same visual language as the rest of the app. Drives the small
// rail dot beside each entry.
export type ActivityTone = "default" | "ok" | "info" | "warning" | "overdue";

const DOT: Record<ActivityTone, string> = {
  default: "bg-muted-foreground",
  ok: "bg-status-ok",
  info: "bg-status-info",
  warning: "bg-status-warning",
  overdue: "bg-status-overdue",
};

// ActivityEntry — one audit event. The actor acted on an object at a time.
// `actor` names the person (drives the InitialsAvatar); `verb` is what they did
// (rendered bold, leading the line); `object` is what it touched. `when` is the
// in-day timestamp shown right-aligned in mono; `day` buckets the entry under a
// header ("Today", "Yesterday", "May 19"). Newest-first is the caller's order.
export type ActivityEntry = {
  id: string;
  actor: string;
  // Optional explicit initials; otherwise derived from `actor`.
  actorInitials?: string;
  verb: string;
  object: ReactNode;
  // Optional second line — a plain-language detail under the headline.
  detail?: ReactNode;
  when: string;
  // The day bucket this entry belongs under ("Today" / "Yesterday" / "May 19").
  day: string;
  tone?: ActivityTone;
};

// ActivityFeed — a by-day grouped chronological audit trail. Entries arrive
// already in newest-first order; the feed walks them in order and emits a
// SectionLabel-style divider each time the `day` changes, so callers control
// ordering and grouping by how they sort. Each row is one atomic unit: a muted
// initials avatar, an actor-bolded headline (actor + verb + object), an optional
// detail line, and a right-aligned mono timestamp — calm and scannable, an audit
// trail a case manager can trust.
export function ActivityFeed({
  entries,
  className,
}: {
  entries: ActivityEntry[];
  className?: string;
}) {
  const groups = groupByDay(entries);

  return (
    <div className={cn("flex flex-col gap-6", className)}>
      {groups.map((group) => (
        <section key={group.day}>
          <SectionLabel className="mb-3">{group.day}</SectionLabel>
          <ol className="flex flex-col">
            {group.entries.map((e) => (
              <li
                key={e.id}
                className="flex gap-3 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0"
              >
                <span className="relative mt-0.5 shrink-0">
                  <InitialsAvatar
                    name={e.actor}
                    initials={e.actorInitials}
                    size="sm"
                    muted
                  />
                  {/* Tone dot — the same status language as the Timeline rail. */}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-card",
                      DOT[e.tone ?? "default"],
                    )}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 text-body leading-snug text-foreground">
                      <PersonName>{e.actor}</PersonName>{" "}
                      <span className="text-muted-foreground">{e.verb}</span>{" "}
                      <span className="text-foreground">{e.object}</span>
                    </p>
                    <Timestamp>{e.when}</Timestamp>
                  </div>
                  {e.detail ? (
                    <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
                      {e.detail}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

// Bucket entries under day headers in arrival order — the caller's sort decides
// which day leads and which entry leads within a day. Consecutive entries that
// share a `day` collapse under one header.
function groupByDay(
  entries: ActivityEntry[],
): { day: string; entries: ActivityEntry[] }[] {
  const groups: { day: string; entries: ActivityEntry[] }[] = [];
  for (const entry of entries) {
    const last = groups[groups.length - 1];
    if (last && last.day === entry.day) {
      last.entries.push(entry);
    } else {
      groups.push({ day: entry.day, entries: [entry] });
    }
  }
  return groups;
}
