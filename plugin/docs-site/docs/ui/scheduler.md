---
id: scheduler
title: Group scheduling
sidebar_position: 9
---

# Group scheduling — Salesforce Health Cloud idiom

`/meetings/:meetingId/schedule` uses the Salesforce Health Cloud
multi-actor scheduling pattern: attendees on the left, an
availability heatmap as the "find a time" canvas in the center, and
a recommended-times widget plus group summary on the right. The
visual chrome stays in our family (Geist + Linear indigo +
hairlines + tokens) — we are borrowing the layout idiom, not the
brand.

## Composition

The page is a `DetailWorkspace` (same chrome as the rest of
`/meetings/:meetingId/*`) with three populated slots:

```tsx
<DetailWorkspace
  titleBar={{
    icon: "📅",
    title: `Schedule — ${studentName}`,
    meta: <span>{requiredAttendees} required attendees · {slots.length} candidate slots</span>,
    actions: <Link href={`/meetings/${meetingId}`}>← Meeting</Link>,
  }}
  innerTabs={{ tabs: meetingInnerTabs, activeId: "schedule" }}
  left={
    <CollapsibleCard title={`Attendees (${rows.length})`} defaultOpen>
      <ul>
        {rows.map((r) => (
          <li key={r.personId}>
            <StatusDot tone={availabilityTone(r)} />
            <strong>{r.displayName}</strong>
            <span>{r.roleLabel} · {availableCount(r)}/{totalSlots} free</span>
          </li>
        ))}
      </ul>
    </CollapsibleCard>
  }
  center={
    <>
      <AvailabilityHeatmap slots={slots} rows={rows} />
      <SlotPicker {...} />
    </>
  }
  right={
    <>
      <WidgetCard title="Recommended slots" subtitle="Ranked by attendee availability">
        {topRanked.map((r, i) => (
          <RankedSlot key={r.slot.id} highlight={i === 0} {...r} />
        ))}
      </WidgetCard>
      <WidgetCard title="Group summary">
        <WidgetStatRow label="Required attendees" value={...} />
        <WidgetStatRow label="Candidate slots" value={...} />
        <WidgetStatRow label="Best slot" value={...} />
      </WidgetCard>
    </>
  }
/>
```

## Ranking algorithm

`rankSlots()` returns the candidate windows sorted by the count of
attendees who are `available` for that column. Ties break in favor
of fewer `hard_conflict`s, then chronological. The top three are
surfaced; the first gets the `Best` badge and an accent-soft
highlight.

## Attendee availability tone

Each attendee carries a `StatusDot` tone derived from the share of
candidate slots they're free for:

| Free-slot ratio | Tone |
|---|---|
| ≥ 60% | success (green) |
| 30–60% | warn (amber) |
| < 30% | danger (red) |

This is a single-glance signal that pairs the dot color with a
shape (the dot itself + the "N/M free" label), so the cue is not
color-only.

## What's intentionally NOT borrowed from Salesforce

- Salesforce blue chrome — we use Linear indigo.
- Skeuomorphic calendar gradients — we keep tokens + hairlines.
- "Service appointment" terminology — we say "meeting".
- "Resource availability" terminology — we say "attendees".
