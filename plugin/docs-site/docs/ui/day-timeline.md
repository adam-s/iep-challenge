---
id: day-timeline
title: DayTimeline
sidebar_position: 11
---

# DayTimeline — vertical day-view calendar

The right-rail "Today's schedule" widget on `/today` uses
`DayTimeline` — a Salesforce Health Cloud-inspired vertical day
calendar in our chrome (Geist + Linear indigo + hairline borders +
tokens). The layout idiom is borrowed; the visual identity stays
ours.

## Anatomy

```
  8 AM    │
  9 AM    │ ┃ Annie K. — ARD
          │ ┃ 9:00 – 10:00 · 4 attendees
 10 AM    │
 11 AM    │ ┃ Marco R. — Re-eval
          │ ┃ 11:00 – 11:45 · 3 attendees
  …       │
```

Thin time gutter on the left (12-hour AM/PM labels). Event cards
positioned absolutely by their `startAt` and `durationMinutes`.
Each card has a 3px accent left-edge bar that carries the tone
(accent / warn / danger / success / neutral) — paired with the
event title + clock range, so the cue is never carried by color
alone.

## Composition

```tsx
import { DayTimeline, WidgetCard } from "@plugin/ui";

const events = todaysMeetings.map((m) => ({
  id: m.id,
  href: `/meetings/${m.id}`,
  startAt: m.scheduledAt,
  durationMinutes: 60,
  title: `${m.studentName} — ARD`,
  subtitle: m.state.replace(/_/g, " "),
  tone: m.isOverdue ? "danger" : "accent",
}));

return (
  <WidgetCard title="Today's schedule" subtitle={timelineSubtitle}>
    <DayTimeline
      events={events}
      fromHour={timelineFromHour}
      toHour={timelineToHour}
      emptyMessage="No meetings scheduled today."
    />
  </WidgetCard>
);
```

## Auto-fit window

A fixed `fromHour={8}` / `toHour={18}` works for business-hours
fixtures but drops anything outside. `/today` walks the events to
expand the window so off-hours meetings (fixtures often land at
the time the seed ran) still appear, then formats a subtitle
("2 meetings between 8 AM and 12 AM").

## Tone vocabulary

| Tone | When | Visual |
|---|---|---|
| `accent` (default) | Normal scheduled meeting | Indigo bar + accent-soft fill |
| `success` | Already held | Green bar + success-soft fill |
| `warn` | Soft conflict / approaching due date | Amber bar + warn-soft fill |
| `danger` | Overdue (missed notice / past convene) | Red bar + danger-soft fill |
| `neutral` | Background / informational | Subtle bar + canvas-soft-2 fill |

## What's intentionally NOT borrowed from Salesforce Health Cloud

- Salesforce blue chrome — we use Linear indigo.
- Skeuomorphic gradients on event cards — we keep hairlines + token
  fills.
- "Resource calendar" / "service appointment" terminology — we say
  "meeting" / "ARD".

## Stories

`Primitives/DayTimeline` (ThreeMeetings / Empty)
