import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Pane, Panes } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Num } from "@/components/ui/num";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/datetime";
import { NewEventButton } from "./new-event-button";
import {
  END_HOUR,
  EVENT_TONE,
  GRID_HEIGHT,
  HOUR_PX,
  START_HOUR,
  eventBox,
  hourLabel,
  hoursSinceMidnight,
  packLanes,
} from "@/lib/calendar";
import { calendarEvents } from "@/lib/sample/calendar";
import { SectionLabel } from "@/components/ui/section";

// Pinned "now" so the demo render is deterministic (Thu May 28, mid-afternoon).
const NOW = "2026-05-28T15:30:00";
const TODAY_YMD = "2026-05-28";

type Day = { dow: string; date: number; ymd: string };
const WEEK: Day[] = [
  { dow: "Sun", date: 24, ymd: "2026-05-24" },
  { dow: "Mon", date: 25, ymd: "2026-05-25" },
  { dow: "Tue", date: 26, ymd: "2026-05-26" },
  { dow: "Wed", date: 27, ymd: "2026-05-27" },
  { dow: "Thu", date: 28, ymd: "2026-05-28" },
  { dow: "Fri", date: 29, ymd: "2026-05-29" },
  { dow: "Sat", date: 30, ymd: "2026-05-30" },
];
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

type View = "day" | "week" | "month";

const LABELS: Record<View, string> = {
  day: "Thursday, May 28, 2026",
  week: "May 24 – 30, 2026",
  month: "May 2026",
};

// Short labels for the scale toggle (the long forms above head the grid).
const LABELS_SHORT: Record<View, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
};

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const view: View = sp.view === "day" ? "day" : sp.view === "month" ? "month" : "week";

  return (
    <Panes cols="lg:grid-cols-[260px_minmax(0,1fr)]">
      <Pane border className="hidden bg-card p-4 lg:flex">
        <NewEventButton className="w-full" />
        <MiniMonth />
        <SectionLabel className="mt-6">
          My calendars
        </SectionLabel>
        <ul className="mt-2 flex flex-col gap-px">
          {[
            { label: "IEP meetings", dot: "bg-primary" },
            { label: "Service sessions", dot: "bg-status-ok" },
            { label: "Deadlines", dot: "bg-status-overdue" },
          ].map((c) => (
            <li key={c.label}>
              <button className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-body text-foreground hover:bg-muted">
                <span aria-hidden className={cn("size-2.5 rounded-sm", c.dot)} />
                {c.label}
              </button>
            </li>
          ))}
        </ul>
      </Pane>

      <Pane className="overflow-hidden">
        <div className="flex h-14 shrink-0 flex-wrap items-center gap-3 border-b border-border px-4">
          <SegmentedControl
            size="sm"
            aria-label="Calendar scale"
            activeId={view}
            segments={(["day", "week", "month"] as const).map((v) => ({
              id: v,
              label: LABELS_SHORT[v],
              href: `/calendar?view=${v}`,
            }))}
          />
          <Button variant="outline" size="sm" asChild>
            <Link href={`/calendar?view=${view}`}>Today</Link>
          </Button>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label="Previous">
              <ChevronLeft strokeWidth={1.75} />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Next">
              <ChevronRight strokeWidth={1.75} />
            </Button>
          </div>
          <span className="text-title font-semibold tracking-tight text-foreground">
            {LABELS[view]}
          </span>
        </div>

        <div className="flex-1 overflow-auto">
          {view === "month" ? <MonthView /> : <TimeGrid days={view === "day" ? [WEEK[4]] : WEEK} />}
        </div>
      </Pane>
    </Panes>
  );
}

function TimeGrid({ days }: { days: Day[] }) {
  const cols = `56px repeat(${days.length}, minmax(0,1fr))`;
  const nowTop = (hoursSinceMidnight(NOW) - START_HOUR) * HOUR_PX;
  return (
    <div className={days.length === 1 ? "" : "min-w-[760px]"}>
      <div
        className="sticky top-0 z-20 grid border-b border-border bg-card"
        style={{ gridTemplateColumns: cols }}
      >
        <div aria-hidden />
        {days.map((d) => {
          const today = d.ymd === TODAY_YMD;
          return (
            <div key={d.ymd} className="border-l border-border px-2 py-2 text-center">
              <div className="text-label text-muted-foreground">{d.dow}</div>
              <div
                className={cn(
                  "mx-auto mt-0.5 flex size-7 items-center justify-center rounded-full text-body font-medium",
                  today ? "bg-primary text-primary-foreground" : "text-foreground",
                )}
              >
                {d.date}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid" style={{ gridTemplateColumns: cols, height: GRID_HEIGHT }}>
        <div className="relative" aria-hidden>
          {HOURS.map((h) => (
            <div
              key={h}
              className="absolute right-2 -translate-y-1/2 text-micro text-muted-foreground"
              style={{ top: (h - START_HOUR) * HOUR_PX }}
            >
              {h === START_HOUR ? "" : <Num className="text-micro">{hourLabel(h)}</Num>}
            </div>
          ))}
        </div>

        {days.map((d) => {
          const placed = packLanes(calendarEvents.filter((e) => e.start.startsWith(d.ymd)));
          const today = d.ymd === TODAY_YMD;
          return (
            <div key={d.ymd} className="relative border-l border-border">
              {HOURS.map((h) => (
                <div
                  key={h}
                  className="absolute inset-x-0 border-t border-border/60"
                  style={{ top: (h - START_HOUR) * HOUR_PX }}
                  aria-hidden
                />
              ))}
              {today && nowTop >= 0 && nowTop <= GRID_HEIGHT ? (
                <div className="absolute inset-x-0 z-10" style={{ top: nowTop }} aria-hidden>
                  <div className="h-px bg-status-overdue" />
                  <div className="absolute -top-1 left-0 size-2 -translate-x-1/2 rounded-full bg-status-overdue" />
                </div>
              ) : null}
              {placed.map(({ event, lane, lanes }) => {
                const box = eventBox(event);
                const widthPct = 100 / lanes;
                const tall = box.height >= 44;
                return (
                  <div
                    key={event.id}
                    className="absolute"
                    style={{
                      top: box.top,
                      height: box.height,
                      left: `calc(${lane * widthPct}% + 2px)`,
                      width: `calc(${widthPct}% - 4px)`,
                    }}
                  >
                    <div
                      className={cn(
                        "flex h-full flex-col overflow-hidden rounded-md border px-1.5 py-1",
                        EVENT_TONE[event.tone],
                      )}
                    >
                      <span className="truncate text-label font-medium leading-tight">
                        {event.title}
                        {event.subtitle ? <span className="font-normal"> · {event.subtitle}</span> : null}
                      </span>
                      {tall ? (
                        <span className="truncate text-micro">
                          {formatTime(event.start)} – {formatTime(event.end)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function monthCells(): { date: number; current: boolean; ymd: string }[] {
  const first = new Date(2026, 4, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { date: d.getDate(), current: d.getMonth() === 4, ymd };
  });
}

function MonthView() {
  const cells = monthCells();
  const dows = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (
    <div className="flex min-h-full flex-col">
      <div className="grid grid-cols-7 border-b border-border bg-card">
        {dows.map((d) => (
          <div
            key={d}
            className="border-l border-border px-2 py-2 text-label font-medium text-muted-foreground first:border-l-0"
          >
            {d}
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7 grid-rows-6">
        {cells.map((c, i) => {
          const dayEvents = calendarEvents.filter((e) => e.start.startsWith(c.ymd));
          const today = c.ymd === TODAY_YMD;
          return (
            <div
              key={i}
              className={cn(
                "min-h-24 border-t border-l border-border p-1.5 [&:nth-child(7n+1)]:border-l-0",
                c.current ? "bg-card" : "bg-surface-sunk",
              )}
            >
              <div className="flex justify-end">
                <Num
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-label",
                    today
                      ? "bg-primary font-medium text-primary-foreground"
                      : c.current
                        ? "text-foreground"
                        : "text-muted-foreground",
                  )}
                >
                  {c.date}
                </Num>
              </div>
              <div className="mt-1 space-y-1">
                {dayEvents.slice(0, 2).map((e) => (
                  <div
                    key={e.id}
                    className={cn(
                      "truncate rounded border px-1.5 py-0.5 text-micro font-medium",
                      EVENT_TONE[e.tone],
                    )}
                  >
                    {e.title}
                  </div>
                ))}
                {dayEvents.length > 2 ? (
                  <div className="px-1 text-micro text-muted-foreground">
                    +{dayEvents.length - 2} more
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MiniMonth() {
  const cells = monthCells();
  const dows = ["S", "M", "T", "W", "T", "F", "S"];
  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-body font-medium text-foreground">May 2026</span>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Previous month">
            <ChevronLeft strokeWidth={1.75} />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Next month">
            <ChevronRight strokeWidth={1.75} />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {dows.map((d, i) => (
          <div key={i} className="text-micro font-medium text-muted-foreground">
            {d}
          </div>
        ))}
        {cells.map((c, i) => {
          const isToday = c.ymd === TODAY_YMD;
          return (
            <div key={i} className="flex justify-center">
              <Num
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-micro",
                  isToday
                    ? "bg-primary font-medium text-primary-foreground"
                    : c.current
                      ? "text-foreground"
                      : "text-muted-foreground",
                )}
              >
                {c.date}
              </Num>
            </div>
          );
        })}
      </div>
    </div>
  );
}

