import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import {
  Badge,
  DetailWorkspace,
  Link,
  WidgetCard,
  WidgetStatRow,
  type PageRenderContext,
} from "@plugin/ui";
import { calendarApiRef, type CalendarEvent } from "../apiRefs.js";
import { CalendarWeekView } from "../components/CalendarWeekView.js";
import { CalendarDayView } from "../components/CalendarDayView.js";
import { CalendarMonthView } from "../components/CalendarMonthView.js";

/**
 * /calendar — persona-aware calendar with Day / Week / Month
 * views. The view is selected via `?view=day|week|month`
 * (default: week). Navigation:
 *   - day:   ?view=day&day=YYYY-MM-DD
 *   - week:  ?view=week&weekStart=YYYY-MM-DD (Sunday)
 *   - month: ?view=month&month=YYYY-MM (any day in the month)
 *
 * All date params parse in LOCAL time so "today" stays
 * unambiguous across timezones.
 */
export async function CalendarPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const identity = await ctx.getApi(identityApiRef);
  const calendar = await ctx.getApi(calendarApiRef);
  const persona = await identity.getActivePersona();

  const now = new Date();
  const view: "day" | "week" | "month" = readView(
    ctx.searchParams.get("view"),
  );

  // Compute the date window for the selected view.
  let rangeStart: Date;
  let rangeEnd: Date;
  let headerLabel: string;
  let monthAnchor: Date = startOfMonth(now);
  if (view === "day") {
    const ymd = ctx.searchParams.get("day");
    rangeStart = ymd !== null ? parseYmdLocal(ymd) : startOfDay(now);
    rangeEnd = new Date(rangeStart.getTime() + 24 * 60 * 60 * 1000);
    headerLabel = rangeStart.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } else if (view === "month") {
    const ym = ctx.searchParams.get("month");
    monthAnchor = ym !== null ? parseYmLocal(ym) : startOfMonth(now);
    // listEvents range covers the visible grid (6 rows × 7
    // cells starting on Sunday on/before the 1st of month).
    const gridStart = new Date(monthAnchor);
    gridStart.setDate(gridStart.getDate() - gridStart.getDay());
    rangeStart = gridStart;
    rangeEnd = new Date(gridStart.getTime() + 42 * 24 * 60 * 60 * 1000);
    headerLabel = monthAnchor.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  } else {
    // week
    const ymd = ctx.searchParams.get("weekStart");
    rangeStart =
      ymd !== null ? parseYmdLocal(ymd) : startOfWeek(now);
    rangeEnd = new Date(rangeStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    headerLabel = `${rangeStart.toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
    })} – ${new Date(rangeStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}`;
  }

  const events: readonly CalendarEvent[] =
    persona !== undefined && persona !== null
      ? calendar.listEvents({
          personaId: persona.id,
          personaKind: persona.kind,
          from: rangeStart.toISOString(),
          to: rangeEnd.toISOString(),
        })
      : [];

  const counts = countEventsByKind(events);

  // Prev / Today / Next URLs.
  // For month view, navigation pivots on the 1st-of-month
  // anchor (monthAnchor) — NOT the grid's Sunday-before-the-1st
  // (rangeStart). Using rangeStart would cause "Prev" from May
  // to land in March because April 26 - 1 month = March 26.
  const navPivot = view === "month" ? monthAnchor : rangeStart;
  const navUrls = buildNavUrls(view, navPivot);

  const viewSwitcher: ReactNode = (
    <div
      className="inline-flex rounded-md border"
      style={{ borderColor: "var(--ui-hairline)" }}
      data-calendar-view-switcher
    >
      {(["day", "week", "month"] as const).map((v) => {
        const active = v === view;
        return (
          <Link
            key={v}
            href={buildViewUrl(v, view === "month" ? monthAnchor : rangeStart)}
            data-view-tab={v}
            data-active={active ? "true" : "false"}
            className="px-3 py-1 text-meta font-medium"
            style={{
              background: active
                ? "var(--ui-accent-soft)"
                : "var(--ui-surface)",
              color: active ? "var(--ui-accent)" : "var(--ui-muted)",
              borderRight: v !== "month" ? "1px solid var(--ui-hairline)" : undefined,
            }}
          >
            {v.charAt(0).toUpperCase() + v.slice(1)}
          </Link>
        );
      })}
    </div>
  );

  // The calendar grid always renders — even with zero events.
  // An "empty calendar" is still the right answer to "what's
  // on my calendar?", and switching views shouldn't swap chrome
  // for an empty-state card.
  const center: ReactNode =
    view === "day"
      ? (
          <CalendarDayView
            dayStart={rangeStart.toISOString()}
            events={events}
            now={now.toISOString()}
          />
        )
      : view === "month"
        ? (
            <CalendarMonthView
              monthAnchor={monthAnchor.toISOString()}
              events={events}
              now={now.toISOString()}
            />
          )
        : (
            <CalendarWeekView
              weekStart={rangeStart.toISOString()}
              events={events}
              now={now.toISOString()}
            />
          );

  return (
    <DetailWorkspace
      titleBar={{
        icon: "📅",
        title: "Calendar",
        meta: (
          <>
            <span>{headerLabel}</span>
            <Badge tone="neutral" appearance="subtle" size="md">
              {events.length} event{events.length === 1 ? "" : "s"}
            </Badge>
            {viewSwitcher}
          </>
        ),
        actions: (
          <>
            <Link href={navUrls.prev} className="text-meta text-accent">
              ← Prev
            </Link>
            <Link href={navUrls.today} className="text-meta text-accent">
              Today
            </Link>
            <Link href={navUrls.next} className="text-meta text-accent">
              Next →
            </Link>
          </>
        ),
      }}
      innerTabs={{ tabs: [], activeId: "" }}
      center={center}
      right={
        <>
          <WidgetCard
            title={`This ${view}`}
            subtitle={`${String(events.length)} event${events.length === 1 ? "" : "s"} on your calendar`}
          >
            <ul className="flex flex-col gap-2">
              {counts.length === 0 ? (
                <li className="text-meta text-muted">No events to count.</li>
              ) : (
                counts.map((c) => (
                  <WidgetStatRow
                    key={c.kind}
                    label={KIND_LABEL[c.kind] ?? c.kind}
                    value={String(c.count)}
                  />
                ))
              )}
            </ul>
          </WidgetCard>
          <WidgetCard title="Tips">
            <ul className="flex flex-col gap-1 text-meta text-muted">
              <li>Click an event to drill into its detail.</li>
              <li>Click a date number in Month view to jump to Day view.</li>
              <li>Use "+ N more" in Month view to see overflowing events.</li>
            </ul>
          </WidgetCard>
        </>
      }
    />
  );
}

/* ── view + url helpers ────────────────────────────────────── */

function readView(raw: string | null): "day" | "week" | "month" {
  if (raw === "day") return "day";
  if (raw === "month") return "month";
  return "week";
}

function parseYmdLocal(s: string): Date {
  // "YYYY-MM-DD" → local midnight of that calendar date.
  const [y, m, d] = s.split("-").map((p) => Number(p));
  if (
    y === undefined ||
    m === undefined ||
    d === undefined ||
    Number.isNaN(y) ||
    Number.isNaN(m) ||
    Number.isNaN(d)
  ) {
    return startOfDay(new Date());
  }
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function parseYmLocal(s: string): Date {
  // "YYYY-MM" → first of the month, local midnight.
  const [y, m] = s.split("-").map((p) => Number(p));
  if (
    y === undefined ||
    m === undefined ||
    Number.isNaN(y) ||
    Number.isNaN(m)
  ) {
    return startOfMonth(new Date());
  }
  return new Date(y, m - 1, 1, 0, 0, 0, 0);
}

function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function startOfWeek(d: Date): Date {
  const r = startOfDay(d);
  r.setDate(r.getDate() - r.getDay()); // Sunday
  return r;
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${String(y)}-${m}-${day}`;
}

function toYm(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${String(y)}-${m}`;
}

function buildViewUrl(view: "day" | "week" | "month", anchor: Date): string {
  if (view === "day") return `/calendar?view=day&day=${toYmd(anchor)}`;
  if (view === "month") return `/calendar?view=month&month=${toYm(anchor)}`;
  return `/calendar?view=week&weekStart=${toYmd(startOfWeek(anchor))}`;
}

function buildNavUrls(
  view: "day" | "week" | "month",
  rangeStart: Date,
): { readonly prev: string; readonly today: string; readonly next: string } {
  if (view === "day") {
    const prev = new Date(rangeStart);
    prev.setDate(prev.getDate() - 1);
    const next = new Date(rangeStart);
    next.setDate(next.getDate() + 1);
    const today = startOfDay(new Date());
    return {
      prev: `/calendar?view=day&day=${toYmd(prev)}`,
      today: `/calendar?view=day&day=${toYmd(today)}`,
      next: `/calendar?view=day&day=${toYmd(next)}`,
    };
  }
  if (view === "month") {
    const prev = new Date(rangeStart);
    prev.setMonth(prev.getMonth() - 1);
    const next = new Date(rangeStart);
    next.setMonth(next.getMonth() + 1);
    const today = startOfMonth(new Date());
    return {
      prev: `/calendar?view=month&month=${toYm(prev)}`,
      today: `/calendar?view=month&month=${toYm(today)}`,
      next: `/calendar?view=month&month=${toYm(next)}`,
    };
  }
  // week
  const prev = new Date(rangeStart);
  prev.setDate(prev.getDate() - 7);
  const next = new Date(rangeStart);
  next.setDate(next.getDate() + 7);
  const today = startOfWeek(new Date());
  return {
    prev: `/calendar?view=week&weekStart=${toYmd(prev)}`,
    today: `/calendar?view=week&weekStart=${toYmd(today)}`,
    next: `/calendar?view=week&weekStart=${toYmd(next)}`,
  };
}

const KIND_LABEL: Record<string, string> = {
  meeting: "IEP meetings",
  "notice-due": "Notices due",
  "ack-due": "Awaiting parent ack",
  "annual-review": "Annual reviews",
  "triennial-reeval": "Triennial reevals",
  "eval-deadline": "Evaluation deadlines",
  "manifestation-due": "Manifestation determinations",
  "service-session": "Service sessions",
  other: "Other",
};

function countEventsByKind(
  events: readonly { readonly kind: string }[],
): readonly { kind: string; count: number }[] {
  const map = new Map<string, number>();
  for (const e of events) map.set(e.kind, (map.get(e.kind) ?? 0) + 1);
  return Array.from(map.entries())
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count);
}
