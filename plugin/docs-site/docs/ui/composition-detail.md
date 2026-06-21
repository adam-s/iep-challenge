---
id: composition-detail
title: Detail workspace
sidebar_position: 3
---

# Detail workspace

Every record-detail page (`/admin/assignments`, `/students/:id`,
`/meetings/:id`, `/feed/:threadId`) shares the same chrome:

```text
┌─ CASES  [Annie K. ✕] [Yuki S. ✕] [Maya L. ✕]            (open records)
├─ 📋  Annie Kowalski                  [+Follow] [Send PWN]
│      IEP case · Student s1 · [Team complete]            (title bar)
├─ ✓ Referral › ✓ Eval › ● Drafting › Meeting › Active    (stages)
├─ FEED · TIMELINE · GOALS · DOCUMENTS · RELATED          (inner tabs)
└─ ┌──────────┬────────────────────────┬────────────────┐
   │  Student │  ┌──────────────────┐  │  Milestones    │
   │  detail  │  │ ActivityFeed     │  │                │
   │  Family  │  │  composer        │  │  Knowledge     │
   │  IEP team│  │  posts…          │  │  (widgets)     │
   │  Clock   │  └──────────────────┘  │                │
   │ (cards)  │  (center)              │                │
   └──────────┴────────────────────────┴────────────────┘
```

## Anatomy

| Slot | Primitive | What goes here |
|---|---|---|
| `recordTabs` | [`ViewsTabs`](../../?path=/story/primitives-viewstabs) | Open-record browser tabs with optional `✕` close |
| `titleBar` | [`WorkspaceTitleBar`](../../?path=/story/primitives-workspacetitlebar) | Icon + record name + meta + actions |
| `stages` (optional) | [`StageProgress`](../../?path=/story/primitives-stageprogress) | Workflow chevrons. Omit for surfaces without a workflow (e.g. message threads) |
| `innerTabs` | [`InnerTabs`](../../?path=/story/primitives-innertabs) | Feed / Timeline / Goals / Documents / Related |
| `left` | [`CollapsibleCard`](../../?path=/story/primitives-collapsiblecard) | Record detail, related entities, statutory clock |
| `center` | [`ActivityFeed`](../../?path=/story/primitives-activityfeed) or tab body | Whatever the active inner tab renders |
| `right` | [`WidgetCard`](../../?path=/story/primitives-widgetcard) | Milestones / Knowledge / Stats |

## Minimal example

```tsx
import {
  DetailWorkspace,
  CollapsibleCard,
  ActivityFeed,
  WidgetCard,
} from "@plugin/ui";

return (
  <DetailWorkspace
    titleBar={{ icon: "📋", title: "Annie Kowalski", meta: ... }}
    stages={{ stages: iepStages }}
    innerTabs={{ tabs, activeId: "feed" }}
    left={<CollapsibleCard title="Student detail">{...}</CollapsibleCard>}
    center={<ActivityFeed posts={posts} composer={composer} />}
    right={<WidgetCard title="Milestones">{...}</WidgetCard>}
  />
);
```

## Inner-tab routing

For pages whose tabs each have their own URL (`/meetings/:id/pwn`,
`/meetings/:id/audit`, etc.), each `InnerTabsTab` accepts an `href`
prop. The chrome stays consistent across sub-routes; each sub-page
loads independently. For pages whose tabs are client-side state
(`?tab=goals`), pass `onClick` instead.

## Story

See `Templates/DetailWorkspace` in Storybook for the full case-detail
and stages-less variants.
