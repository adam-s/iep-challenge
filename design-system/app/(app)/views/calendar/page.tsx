import { Columns, Rail } from "@/components/layout";
import { Page, PageBody, PageHeader } from "@/components/page";
import type { BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Flag } from "lucide-react";
import { Num } from "@/components/ui/num";
import { SectionLabel } from "@/components/ui/section";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  PRIORITY,
  calendarEvents,
  calendarHours,
  dayDates,
  planningBacklog,
  weekDays,
} from "@/lib/sample/views";
import { cn } from "@/lib/utils";

// Calendar view — a planner week grid with positioned events, beside a planning
// backlog rail. Events are absolutely placed by start/end against an hour grid;
// each is toned via the status/accent surfaces (no raw color). Today (Thu) is
// highlighted. Server Component.
const ROW_REM = 3.25;
const FIRST = calendarHours[0];
const TODAY = 3; // Thu (NOW = May 28)

const EVENT_TONE: Record<BadgeTone, string> = {
  none: "bg-surface-sunk border-border text-muted-foreground",
  neutral: "bg-surface-sunk border-border text-muted-foreground",
  info: "bg-surface-accent border-surface-accent-border text-primary",
  accent: "bg-surface-accent border-surface-accent-border text-primary",
  ok: "bg-status-ok-surface border-status-ok-border text-status-ok-fg",
  warning: "bg-status-warning-surface border-status-warning-border text-status-warning-fg",
  overdue: "bg-status-overdue-surface border-status-overdue-border text-status-overdue-fg",
};

const hourLabel = (h: number) => (h < 12 ? `${h} am` : h === 12 ? "12 pm" : `${h - 12} pm`);

export default function CalendarView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Calendar"
        title="Planner"
        description="The week ahead, by the hour. Drag-to-create is mocked — this is a layout demo."
        actions={
          <SegmentedControl
            aria-label="Calendar scope"
            activeId="week"
            segments={[
              { id: "day", label: "Day" },
              { id: "week", label: "Week" },
              { id: "month", label: "Month" },
            ]}
          />
        }
      />
      <PageBody>
        <Columns preset="rail-main" className="[--nav-w:13rem]">
          {/* planning backlog */}
          <Rail>
            <section>
              <SectionLabel className="mb-2">To schedule</SectionLabel>
              <ul className="space-y-2">
                {planningBacklog.map((p) => (
                  <li key={p.id}>
                    <Card size="sm" className="flex-row items-center gap-2 p-2">
                      <Flag className={cn("size-3.5 shrink-0", PRIORITY[p.priority].flag)} strokeWidth={2} aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-label text-foreground">{p.title}</span>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          </Rail>

          {/* week grid */}
          <Card className="overflow-hidden p-0">
            {/* day headers */}
            <div className="flex border-b border-border">
              <div className="w-14 shrink-0" />
              <div className="grid flex-1 grid-cols-7">
                {weekDays.map((d, i) => (
                  <div key={d} className="border-l border-border px-2 py-2 text-center first:border-l-0">
                    <SectionLabel>{d}</SectionLabel>
                    <Num variant="meta" className={cn("mt-0.5 block", i === TODAY ? "text-primary" : "text-foreground")}>{dayDates[i]}</Num>
                  </div>
                ))}
              </div>
            </div>
            {/* body */}
            <div className="flex">
              {/* hour gutter */}
              <div className="w-14 shrink-0">
                {calendarHours.map((h) => (
                  <div key={h} className="relative border-t border-border first:border-t-0" style={{ height: `${ROW_REM}rem` }}>
                    <span className="absolute -top-2 right-2 bg-card px-1 text-micro text-muted-foreground">{hourLabel(h)}</span>
                  </div>
                ))}
              </div>
              {/* day columns */}
              <div className="grid flex-1 grid-cols-7">
                {weekDays.map((d, di) => (
                  <div
                    key={d}
                    className="relative border-l border-border first:border-l-0"
                    style={{ height: `${calendarHours.length * ROW_REM}rem` }}
                  >
                    {calendarHours.map((h, hi) => (
                      <div key={h} className={cn("absolute inset-x-0 border-t border-border", hi === 0 && "border-t-0")} style={{ top: `${hi * ROW_REM}rem` }} />
                    ))}
                    {calendarEvents
                      .filter((e) => e.day === di)
                      .map((e) => (
                        <div
                          key={e.id}
                          className={cn("absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-1", EVENT_TONE[e.tone])}
                          style={{ top: `${(e.start - FIRST) * ROW_REM}rem`, height: `${(e.end - e.start) * ROW_REM}rem` }}
                        >
                          <span className="block truncate text-micro font-medium">{e.title}</span>
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </Columns>
      </PageBody>
    </Page>
  );
}
