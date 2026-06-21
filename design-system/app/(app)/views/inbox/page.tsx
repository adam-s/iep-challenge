import {
  AtSign,
  CalendarClock,
  GitBranch,
  MessageSquare,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Row } from "@/components/ui/row";
import { SectionLabel } from "@/components/ui/section";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Timestamp } from "@/components/ui/timestamp";
import { notifications, type Notification } from "@/lib/sample/views";
import { cn } from "@/lib/utils";

// Inbox view — notifications grouped by recency. The Primary/Other/Cleared toggle
// is the SegmentedControl idiom; each row is a kind-tile + headline + source +
// time, with an unread accent dot. Server Component.
const KIND: Record<Notification["kind"], { icon: LucideIcon; tile: string }> = {
  mention: { icon: AtSign, tile: "bg-surface-accent text-primary" },
  assigned: { icon: UserPlus, tile: "bg-status-info-surface text-status-info-fg" },
  comment: { icon: MessageSquare, tile: "bg-muted text-muted-foreground" },
  status: { icon: GitBranch, tile: "bg-muted text-muted-foreground" },
  due: { icon: CalendarClock, tile: "bg-status-warning-surface text-status-warning-fg" },
};

const DAYS: Notification["day"][] = ["Today", "Last 7 days"];

export default function InboxView() {
  return (
    <Page>
      <PageBody className="py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionLabel>Inbox</SectionLabel>
          <SegmentedControl
            aria-label="Inbox filter"
            activeId="primary"
            segments={[
              { id: "primary", label: "Primary" },
              { id: "other", label: "Other" },
              { id: "cleared", label: "Cleared" },
            ]}
          />
        </div>
        {DAYS.map((day) => {
          const items = notifications.filter((n) => n.day === day);
          if (!items.length) return null;
          return (
            <section key={day} className="space-y-2">
              <SectionLabel>{day}</SectionLabel>
              <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
                {items.map((n) => (
                  <NotificationRow key={n.id} notification={n} />
                ))}
              </div>
            </section>
          );
        })}
      </PageBody>
    </Page>
  );
}

function NotificationRow({ notification: n }: { notification: Notification }) {
  const kind = KIND[n.kind];
  return (
    <Row className="items-start last:border-b-0">
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", kind.tile)}>
        <kind.icon className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <span className={cn("block text-body leading-snug", n.unread ? "font-medium text-foreground" : "text-foreground")}>
          {n.title}
        </span>
        <span className="text-label text-muted-foreground">{n.source}</span>
      </div>
      <Timestamp className="ml-auto">{n.when}</Timestamp>
      {n.unread ? <span aria-label="Unread" className="size-2 shrink-0 self-center rounded-full bg-primary" /> : <span className="size-2 shrink-0" />}
    </Row>
  );
}
