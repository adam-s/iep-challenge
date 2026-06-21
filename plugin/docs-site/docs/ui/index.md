---
id: index
title: UI primitives
sidebar_label: Overview
sidebar_position: 1
---

# UI primitives

`@plugin/ui` ships every cross-cutting visual primitive plugins use to
compose pages. Two layers:

- **Primitives** — atoms with a small, focused responsibility
  (`DataTable`, `Badge`, `Avatar`, `WidgetCard`, `CollapsibleCard`,
  …). Each lives at `packages/ui/src/primitives/<Name>.tsx` with a
  sibling `.stories.tsx` for visual reference in Storybook.
- **Templates** — page-level chrome (`ListWorkspace`,
  `DetailWorkspace`) that assemble primitives into the Salesforce
  Health-Cloud-style 3-pane composition the product uses across all
  surfaces.

Two composition templates are the load-bearing surfaces:

- [List workspace](./composition-list.md) — the chrome behind every
  list page: VIEWS tab strip → title bar → inner tabs → 3-column
  (left facets, center table, right widgets).
- [Detail workspace](./composition-detail.md) — the chrome behind
  every record-detail page: record tabs → title bar → stage progress
  → inner tabs → 3-column (left collapsible cards, center body,
  right widgets).

## Primitives shipped this iter

| Primitive | What | Story |
|---|---|---|
| `ListWorkspace` | List-page template | `Templates/ListWorkspace` |
| `DetailWorkspace` | Detail-page template | `Templates/DetailWorkspace` |
| `WorkspaceTitleBar` | Icon + title + meta + actions row | `Primitives/WorkspaceTitleBar` |
| `ViewsTabs` | Saved-view / record-tab browser strip | `Primitives/ViewsTabs` |
| `InnerTabs` | Uppercase secondary-tab strip | `Primitives/InnerTabs` |
| `FacetList` + `FacetItem` | Left-rail multi-select filter | `Primitives/FacetList` |
| `CollapsibleCard` | Left-rail container | `Primitives/CollapsibleCard` |
| `WidgetCard` | Right-rail container | `Primitives/WidgetCard` |
| `WidgetStatRow` | Label / value row | `Primitives/WidgetStatRow` |
| `BreakdownRow` | Label / count + tone-bar progress | `Primitives/BreakdownRow` |
| `DataTable` | Real `<table>` w/ sort / select / density | `Primitives/DataTable` |
| `PageToolbar` + `DensityToggle` | Search + chips + density | `Primitives/PageToolbar` |
| `StageProgress` | Salesforce-style workflow chevrons | `Primitives/StageProgress` |
| `ActivityFeed` | Composer + post stream | `Primitives/ActivityFeed` |

## Design tokens

Every primitive consumes CSS variables from
[`tokens.css`](./tokens.md) — never literal hex / px values.
`packages/ui/src/uiTokenBoundary.test.ts` enforces the rule in CI.
