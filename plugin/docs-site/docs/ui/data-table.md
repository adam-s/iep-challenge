---
id: data-table
title: DataTable + PageToolbar
sidebar_position: 4
---

# DataTable + PageToolbar

The canonical FAANG-tier enterprise table — used by every list-page
center pane that displays tabular records. Always paired with
`PageToolbar` for search + filter-chip + density.

## Features

- Real semantic `<table>` / `<thead>` / `<tbody>` / `<tr>` / `<td>`
- Sticky header on vertical scroll
- Sortable columns (click header chevron; null/missing sort to the
  end automatically)
- Three densities: `compact` (40px row) / `regular` (48px) /
  `relaxed` (56px)
- Right-align + tabular-nums on numeric columns
- Em-dash (—) for null/empty cells (so the eye doesn't slip a row)
- Hover-row highlight
- Optional bulk-action bar slides up from the bottom when ≥1 row is
  selected
- Empty-state slot

## Minimal example

```tsx
import { DataTable, PageToolbar, DensityToggle } from "@plugin/ui";

const columns: DataTableColumn<Person>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (p) => p.name,
    minWidth: 200,
    cell: (p) => p.name,
  },
  {
    id: "grade",
    header: "Grade",
    align: "right",
    numeric: true,
    sortValue: (p) => p.grade,
    width: 80,
    cell: (p) => p.grade,
  },
];

return (
  <>
    <PageToolbar
      searchValue={q}
      onSearchChange={setQ}
      searchPlaceholder="Search…"
      densityToggle={<DensityToggle value={density} onChange={setDensity} />}
    />
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(p) => p.id}
      density={density}
      initialSort={{ columnId: "name", direction: "asc" }}
    />
  </>
);
```

## Story

`Primitives/DataTable` (Regular / Compact / Relaxed / WithBulkActions / Empty)
and `Primitives/PageToolbar` (SearchOnly / WithFiltersAndDensity).
