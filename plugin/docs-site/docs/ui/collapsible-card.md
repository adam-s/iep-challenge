---
id: collapsible-card
title: CollapsibleCard + WidgetCard
sidebar_position: 5
---

# CollapsibleCard + WidgetCard

The two left/right rail container primitives. Use `CollapsibleCard`
on the LEFT rail (facets, profile sections, statutory clocks the
user can fold away). Use `WidgetCard` on the RIGHT rail (stats,
breakdowns, milestones, knowledge links the user reads at a glance).

The visual treatment is intentionally different — the left rail has
chevron-collapsing surfaces with `--ui-hairline-soft` borders; the
right rail has slightly more elevated `WidgetCard`s with
`--ui-hairline` borders, an optional icon callout, and a header
subtitle.

## CollapsibleCard

```tsx
<CollapsibleCard title="Role" defaultOpen headerRight={clearLink}>
  <FacetList>
    <FacetItem label="Case manager" count={4} checked onChange={...} />
  </FacetList>
</CollapsibleCard>
```

Story: `Primitives/CollapsibleCard`.

## WidgetCard

```tsx
<WidgetCard title="Roles breakdown" subtitle="By directory kind">
  <ul className="flex flex-col gap-1.5">
    <BreakdownRow label="Case manager" count={4} total={30} />
  </ul>
</WidgetCard>
```

Story: `Primitives/WidgetCard`.
