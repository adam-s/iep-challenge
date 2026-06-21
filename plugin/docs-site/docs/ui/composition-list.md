---
id: composition-list
title: List workspace
sidebar_position: 2
---

# List workspace

Every list page in the product (Staff, Students, Assignments, Today,
Meetings, Compliance, Feed, Broadcasts, Workflows, Admin, Persona
switcher) shares the same chrome:

```text
┌─ VIEWS  [All staff] [Recently added] [+ View ▾]          (saved views)
├─ 👥  Staff directory                       [Export] [+ Add staff]
│      30 people across 9 roles · District directory       (title bar)
├─ TABLE · CARDS · ACTIVITY                                (inner tabs)
└─ ┌──────────┬────────────────────────┬────────────────┐
   │  Status  │  Search…    [chips]    │  Directory     │
   │  Role    │  ┌──────────────────┐  │  stats         │
   │  Added   │  │ DataTable        │  │                │
   │  (facets)│  │                  │  │  Roles         │
   │          │  └──────────────────┘  │  breakdown     │
   │  ...     │  (center)              │  (widgets)     │
   └──────────┴────────────────────────┴────────────────┘
```

## Anatomy

| Slot | Primitive | What goes here |
|---|---|---|
| `views` | [`ViewsTabs`](../../?path=/story/primitives-viewstabs) | Saved-view tab strip with optional `+ View` CTA |
| `titleBar` | [`WorkspaceTitleBar`](../../?path=/story/primitives-workspacetitlebar) | Icon-square + title + meta + actions |
| `innerTabs` | [`InnerTabs`](../../?path=/story/primitives-innertabs) | Uppercase secondary tabs (Table / Cards / Activity) |
| `left` | [`CollapsibleCard`](../../?path=/story/primitives-collapsiblecard) + [`FacetList`](../../?path=/story/primitives-facetlist) | Filter facets — hidden below `lg:` |
| `center` | `DataTable` or any composition | Table or list. `centerVariant="raw"` skips the surface wrapper for pages whose center already has its own cards |
| `right` | [`WidgetCard`](../../?path=/story/primitives-widgetcard) | Stats / breakdowns — hidden below `xl:` |

## Minimal example

```tsx
import { ListWorkspace, WidgetCard, WidgetStatRow } from "@plugin/ui";

return (
  <ListWorkspace
    titleBar={{
      icon: "🎓",
      title: "Students",
      meta: <span>{rows.length} in system</span>,
    }}
    center={<DataTable columns={cols} rows={rows} rowKey={(r) => r.id} />}
    right={
      <WidgetCard title="Roster stats">
        <ul className="flex flex-col gap-2">
          <WidgetStatRow label="Students" value={String(rows.length)} />
        </ul>
      </WidgetCard>
    }
  />
);
```

## Two surface variants

`centerVariant: "card" | "raw"`:

- `card` (default) — the center is wrapped in a bordered white
  surface. Use with `DataTable` (the table is the surface).
- `raw` — transparent flex container. Use when the center already
  has its own cards (`PersonRow` / `ItemRow` stacks, ClockCard
  grids, message reading panes). Avoids the nested-card
  anti-pattern.

The decision rule: *does the center contribute its own bordered
surface?* If yes → `raw`. If no → `card`.

## Story

See `Templates/ListWorkspace` in Storybook for the full and raw-variant
stories.
