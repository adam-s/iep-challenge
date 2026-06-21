"use client";

/**
 * EntityListWorkspace — opinionated wrapper around
 * ListWorkspace + PageToolbar + DataTable + a single
 * "Roster" right-rail widget (M7).
 *
 * Collapses the per-page boilerplate that the original
 * StudentsWorkspace + PeopleWorkspace duplicated:
 *
 *   - top bar with search + filter chips
 *   - left-rail facet column rendered from
 *     `FacetColumn[]` config (one card per facet)
 *   - center DataTable with empty-state
 *   - right-rail summary widget (label + value rows)
 *   - drawer trigger for "+ Add" affordance
 *
 * Each call site reduces to a config object describing
 * the facets, the columns, the row data, and the empty-
 * state copy. The redundant chrome (saved-view tabs that
 * just set one facet, breakdown widgets that duplicate
 * left-rail facets, empty Activity inner tabs) was
 * audited away in M7.
 */
import type { ReactNode } from "react";
import { CollapsibleCard } from "./CollapsibleCard.js";
import { DataTable, type DataTableColumn } from "./DataTable.js";
import { FacetItem, FacetList } from "./FacetList.js";
import { ListWorkspace } from "./ListWorkspace.js";
import {
  DensityToggle,
  PageToolbar,
  type DensityValue,
  type PageToolbarFilterChip,
} from "./PageToolbar.js";
import { WidgetCard } from "./WidgetCard.js";
import { WidgetStatRow } from "./WidgetStatRow.js";
import type { BadgeTone } from "./Badge.js";
import type { StatusDotTone } from "./StatusDot.js";

export interface FacetItemSpec {
  readonly value: string;
  readonly label: string;
  readonly count: number;
  readonly tone?: BadgeTone & StatusDotTone;
}

export interface FacetColumnSpec {
  readonly id: string;
  readonly title: string;
  readonly defaultOpen?: boolean;
  readonly items: readonly FacetItemSpec[];
  readonly selected: ReadonlySet<string>;
  readonly onToggle: (value: string) => void;
  readonly onClear: () => void;
}

export interface RosterStatSpec {
  readonly label: string;
  readonly value: string;
}

export interface EntityListWorkspaceProps<R> {
  readonly icon: ReactNode;
  readonly title: string;
  readonly meta?: ReactNode;
  readonly actions?: ReactNode;
  readonly searchValue: string;
  readonly onSearchChange: (v: string) => void;
  readonly searchPlaceholder: string;
  readonly filterChips: readonly PageToolbarFilterChip[];
  readonly density: DensityValue;
  readonly onDensityChange: (v: DensityValue) => void;
  readonly facets: readonly FacetColumnSpec[];
  readonly columns: readonly DataTableColumn<R>[];
  readonly rows: readonly R[];
  readonly rowKey: (r: R) => string;
  readonly initialSort?: { columnId: string; direction: "asc" | "desc" };
  readonly emptyState: ReactNode;
  /** Optional roster stats — one summary card on the right. */
  readonly rosterStats?: readonly RosterStatSpec[];
  /** Optional secondary right-rail content (rare). */
  readonly rightExtras?: ReactNode;
}

export function EntityListWorkspace<R>(
  props: EntityListWorkspaceProps<R>,
): ReactNode {
  return (
    <ListWorkspace
      titleBar={{
        icon: props.icon,
        title: props.title,
        ...(props.meta !== undefined ? { meta: props.meta } : {}),
        ...(props.actions !== undefined ? { actions: props.actions } : {}),
      }}
      left={
        <>
          {props.facets.map((facet) => (
            <CollapsibleCard
              key={facet.id}
              title={facet.title}
              defaultOpen={facet.defaultOpen ?? true}
              headerRight={
                facet.selected.size > 0 ? (
                  <button
                    type="button"
                    onClick={facet.onClear}
                    className="text-label text-muted underline"
                  >
                    Clear
                  </button>
                ) : undefined
              }
            >
              <FacetList>
                {facet.items.map((item) => (
                  <FacetItem
                    key={item.value}
                    label={item.label}
                    count={item.count}
                    checked={facet.selected.has(item.value)}
                    onChange={() => facet.onToggle(item.value)}
                    {...(item.tone !== undefined ? { tone: item.tone } : {})}
                  />
                ))}
              </FacetList>
            </CollapsibleCard>
          ))}
        </>
      }
      center={
        <>
          <PageToolbar
            searchValue={props.searchValue}
            onSearchChange={props.onSearchChange}
            searchPlaceholder={props.searchPlaceholder}
            filterChips={props.filterChips}
            densityToggle={
              <DensityToggle
                value={props.density}
                onChange={props.onDensityChange}
              />
            }
          />
          <div className="flex-1 min-h-0 overflow-auto">
            <DataTable<R>
              columns={props.columns}
              rows={props.rows}
              rowKey={props.rowKey}
              density={props.density}
              {...(props.initialSort !== undefined
                ? { initialSort: props.initialSort }
                : {})}
              empty={props.emptyState}
            />
          </div>
        </>
      }
      right={
        <>
          {props.rosterStats !== undefined && props.rosterStats.length > 0 && (
            <WidgetCard title="Roster">
              <ul className="flex flex-col gap-2">
                {props.rosterStats.map((s) => (
                  <WidgetStatRow key={s.label} label={s.label} value={s.value} />
                ))}
              </ul>
            </WidgetCard>
          )}
          {props.rightExtras}
        </>
      }
    />
  );
}
