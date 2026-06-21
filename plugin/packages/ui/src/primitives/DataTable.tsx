"use client";

/**
 * DataTable — the canonical data grid (iter 78).
 *
 * Built from the design fundamentals catalogued in
 * plugin/temp/design-polish-reference.md, specifically:
 *   - Pencil & Paper "Enterprise Data Tables"
 *   - UIPrep "Ultimate Guide to Designing Data Tables"
 *   - Refactoring UI on data alignment + hierarchy
 *
 * Hard rules baked in:
 *   - Real <table>/<thead>/<tbody> semantics (screen-reader navigable)
 *   - Sticky <thead> on vertical scroll
 *   - Hover highlights the entire row (ruler-across pattern)
 *   - Left-align text columns, right-align numeric size columns
 *   - Tabular numerals on numeric cells
 *   - Hairline row dividers (no zebra — incompatible with hover states)
 *   - Sortable column headers with chevron affordance
 *   - 13px cell text with 1.4 line-height (density-readability sweet spot)
 *   - Three densities (compact 40px / regular 48px / relaxed 56px)
 *   - Em-dash for empty cells (eye doesn't skip a row)
 *   - Truncate-with-ellipsis + title-tooltip on cells
 *   - Checkbox column on left (appears on row hover)
 *   - Bulk-action bar slides up from the bottom when ≥1 row selected
 *
 * The companion <PageToolbar> primitive supplies the search +
 * filter chips above the table; this primitive just renders the
 * grid + handles in-table interaction (sort, select).
 */
import {
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export type DataTableDensity = "compact" | "regular" | "relaxed";
export type DataTableAlign = "left" | "right" | "center";

export interface DataTableColumn<Row> {
  readonly id: string;
  readonly header: ReactNode;
  /** Cell renderer; returns a ReactNode or string. Null/undefined
   *  render as em-dash automatically. */
  readonly cell: (row: Row) => ReactNode;
  /** Optional sort accessor — return string/number/null for sort
   *  comparison. When omitted, the column is not sortable. */
  readonly sortValue?: (row: Row) => string | number | null;
  /** Fixed column width (px or "120px"/"15%"). */
  readonly width?: number | string;
  /** Min column width when not fixed. */
  readonly minWidth?: number | string;
  /** Alignment. Default "left"; "right" auto-applies tabular-nums. */
  readonly align?: DataTableAlign;
  /** When true, applies tabular-nums (overrides align default). */
  readonly numeric?: boolean;
}

export interface DataTableProps<Row> {
  readonly columns: ReadonlyArray<DataTableColumn<Row>>;
  readonly rows: readonly Row[];
  readonly rowKey: (row: Row) => string;
  /** Initial sort. Stable, persists in component state. */
  readonly initialSort?: { columnId: string; direction: "asc" | "desc" };
  /** Density. Defaults to "regular" (48px row height). */
  readonly density?: DataTableDensity;
  /** When set, rows are clickable (cursor-pointer + onClick). */
  readonly onRowClick?: (row: Row) => void;
  /** Bulk-action bar renderer; receives the selected keys + clear
   *  fn. When undefined, no checkboxes are rendered. */
  readonly bulkActions?: (
    keys: readonly string[],
    clear: () => void,
  ) => ReactNode;
  /** Empty-state slot when `rows` is empty after filter/sort. */
  readonly empty?: ReactNode;
}

const DENSITY_HEIGHT: Record<DataTableDensity, number> = {
  compact: 40,
  regular: 48,
  relaxed: 56,
};

const DENSITY_FONT_SIZE: Record<DataTableDensity, string> = {
  compact: "12px",
  regular: "13px",
  relaxed: "14px",
};

export function DataTable<Row>(props: DataTableProps<Row>): ReactNode {
  const density = props.density ?? "regular";
  const wantsSelection = props.bulkActions !== undefined;

  const [sort, setSort] = useState<{
    columnId: string;
    direction: "asc" | "desc";
  } | null>(props.initialSort ?? null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const sortedRows = useMemo(() => {
    if (sort === null) return props.rows;
    const col = props.columns.find((c) => c.id === sort.columnId);
    if (!col?.sortValue) return props.rows;
    const accessor = col.sortValue;
    const dir = sort.direction === "asc" ? 1 : -1;
    return [...props.rows].sort((a, b) => {
      const va = accessor(a);
      const vb = accessor(b);
      // nulls last
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === "number" && typeof vb === "number") {
        return (va - vb) * dir;
      }
      return String(va).localeCompare(String(vb)) * dir;
    });
  }, [props.rows, props.columns, sort]);

  const onHeaderClick = (col: DataTableColumn<Row>): void => {
    if (col.sortValue === undefined) return;
    setSort((cur) => {
      if (cur === null || cur.columnId !== col.id) {
        return { columnId: col.id, direction: "asc" };
      }
      if (cur.direction === "asc")
        return { columnId: col.id, direction: "desc" };
      return null; // 3rd click clears sort
    });
  };

  const allKeys = useMemo(
    () => sortedRows.map((r) => props.rowKey(r)),
    [sortedRows, props],
  );
  const allSelected =
    allKeys.length > 0 && allKeys.every((k) => selected.has(k));
  const someSelected =
    !allSelected && allKeys.some((k) => selected.has(k));
  const selectedKeys = useMemo(() => [...selected], [selected]);

  const toggleAll = (): void => {
    setSelected(allSelected ? new Set() : new Set(allKeys));
  };
  const toggleRow = (key: string): void => {
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const clearSelection = (): void => setSelected(new Set());

  const rowHeight = DENSITY_HEIGHT[density];
  const fontSize = DENSITY_FONT_SIZE[density];

  return (
    <div className="relative flex w-full flex-col">
      <div className="w-full overflow-x-auto bg-surface">
        <table
          className="w-full border-collapse text-ink"
          style={{
            // density-driven; can't be a static Tailwind utility
            fontSize,
            lineHeight: 1.4,
            fontVariantNumeric: "tabular-nums",
          }}
          data-table
        >
          <thead>
            <tr className="border-b border-hairline">
              {wantsSelection && (
                <th
                  scope="col"
                  className="sticky top-0 z-10 w-9 border-b border-hairline bg-canvas-soft px-3 py-2 text-left"
                >
                  <Checkbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={toggleAll}
                    ariaLabel="Select all rows"
                  />
                </th>
              )}
              {props.columns.map((col) => {
                const align = col.align ?? "left";
                const sortable = col.sortValue !== undefined;
                const isSorted = sort?.columnId === col.id;
                const dir = isSorted ? sort.direction : null;
                return (
                  <th
                    key={col.id}
                    scope="col"
                    onClick={() => onHeaderClick(col)}
                    className={[
                      "sticky top-0 z-10 select-none whitespace-nowrap border-b border-hairline bg-canvas-soft px-3 py-2 text-label font-medium text-muted",
                      sortable ? "cursor-pointer" : "cursor-default",
                    ].join(" ")}
                    style={{
                      // per-column dynamic — can't be Tailwind classes
                      textAlign: align,
                      width: col.width,
                      minWidth: col.minWidth,
                      letterSpacing: "0.02em",
                    }}
                  >
                    <span className="inline-flex items-center gap-1">
                      <span>{col.header}</span>
                      {sortable && <SortChevron direction={dir} />}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={
                    props.columns.length + (wantsSelection ? 1 : 0)
                  }
                  className="bg-surface px-3 py-12 text-center text-muted"
                >
                  {props.empty ?? "—"}
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => {
                const key = props.rowKey(row);
                const isSelected = selected.has(key);
                const rowStyle: CSSProperties = {
                  height: rowHeight,
                };
                return (
                  <tr
                    key={key}
                    data-row-key={key}
                    data-selected={isSelected ? "true" : undefined}
                    onClick={
                      props.onRowClick !== undefined
                        ? () => props.onRowClick?.(row)
                        : undefined
                    }
                    className={[
                      "group border-b border-hairline-soft transition-colors hover:bg-canvas-soft",
                      isSelected ? "bg-accent-soft" : "",
                      props.onRowClick !== undefined
                        ? "cursor-pointer"
                        : "cursor-default",
                    ].join(" ")}
                    style={rowStyle}
                  >
                    {wantsSelection && (
                      <td
                        className="w-9 px-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Checkbox
                          checked={isSelected}
                          onChange={() => toggleRow(key)}
                          ariaLabel={`Select row ${key}`}
                          // Show only on hover or when selected
                          className={
                            isSelected
                              ? ""
                              : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                          }
                        />
                      </td>
                    )}
                    {props.columns.map((col) => {
                      const align = col.align ?? "left";
                      const numeric =
                        col.numeric ?? align === "right";
                      const value = col.cell(row);
                      const isEmpty =
                        value === null ||
                        value === undefined ||
                        (typeof value === "string" && value.length === 0);
                      return (
                        <td
                          key={col.id}
                          className={[
                            "overflow-hidden text-ellipsis whitespace-nowrap px-3 align-middle",
                            isEmpty ? "text-subtle" : "text-ink",
                          ].join(" ")}
                          style={{
                            // per-column dynamic; can't be Tailwind classes
                            textAlign: align,
                            fontVariantNumeric: numeric
                              ? "tabular-nums"
                              : undefined,
                            maxWidth: col.width ?? "20rem",
                          }}
                          title={
                            typeof value === "string"
                              ? value
                              : undefined
                          }
                        >
                          {isEmpty ? "—" : value}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {wantsSelection && selectedKeys.length > 0 && (
        <div
          className="sticky bottom-0 z-20 flex items-center justify-between gap-3 border-t border-hairline bg-surface px-4 py-2 shadow-[0_-8px_24px_-12px_rgba(15,15,20,0.10),0_-2px_4px_-2px_rgba(15,15,20,0.06)]"
          data-bulk-actions
        >
          <div className="flex items-center gap-3">
            <span className="text-label font-medium text-ink">
              {selectedKeys.length} selected
            </span>
            <button
              type="button"
              onClick={clearSelection}
              className="text-label text-muted underline"
            >
              Clear
            </button>
          </div>
          <div className="flex items-center gap-2">
            {props.bulkActions?.(selectedKeys, clearSelection)}
          </div>
        </div>
      )}
    </div>
  );
}

function SortChevron({
  direction,
}: {
  direction: "asc" | "desc" | null;
}): ReactNode {
  return (
    <svg
      width={10}
      height={10}
      viewBox="0 0 10 10"
      aria-hidden
      style={{
        color: "var(--ui-muted)",
        opacity: direction === null ? 0.35 : 1,
      }}
    >
      {direction === "asc" ? (
        <path d="M5 2.5l3.5 4h-7z" fill="currentColor" />
      ) : direction === "desc" ? (
        <path d="M5 7.5L1.5 3.5h7z" fill="currentColor" />
      ) : (
        <>
          <path d="M5 2l2.5 2.5h-5z" fill="currentColor" opacity={0.5} />
          <path d="M5 8l2.5-2.5h-5z" fill="currentColor" opacity={0.5} />
        </>
      )}
    </svg>
  );
}

function Checkbox(props: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  ariaLabel: string;
  className?: string;
}): ReactNode {
  return (
    <input
      type="checkbox"
      checked={props.checked}
      ref={(el) => {
        if (el) el.indeterminate = props.indeterminate ?? false;
      }}
      onChange={props.onChange}
      aria-label={props.ariaLabel}
      className={["h-4 w-4 cursor-pointer", props.className]
        .filter(Boolean)
        .join(" ")}
      style={{
        accentColor: "var(--ui-accent)",
        verticalAlign: "middle",
      }}
    />
  );
}
