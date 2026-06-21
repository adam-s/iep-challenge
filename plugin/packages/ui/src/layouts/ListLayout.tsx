/**
 * ListLayout — header + optional toolbar + list body (or empty state).
 *
 * Iter 60. The shape every list surface uses:
 *   - /students (cards + table toggle)
 *   - /meetings (week buckets)
 *   - /feed (priority-bucketed threads)
 *   - /administrator/broadcasts
 *
 * Composes:
 *   header  — PageHeader (with slot extensions from iter 58)
 *   toolbar — optional row above the list (view toggle, filters, search)
 *   children — the list itself (typically a SectionStack of sections,
 *              each containing a list of PersonRow / ItemRow)
 *   empty   — optional EmptyState rendered instead of children when
 *             there's nothing to show. Falls through to children if
 *             not provided.
 *
 * Vertical rhythm:
 *   header → toolbar → body: --ui-gap-section (24px)
 *   outer top/bottom padding: --ui-space-8 / --ui-space-12
 *   horizontal padding mirrors DetailLayout's `page` mode by default.
 *
 * The list itself decides whether to use SectionStack inside or
 * whether to be a single ul/ol; ListLayout doesn't impose that.
 */
import type { CSSProperties, ReactNode } from "react";

export interface ListLayoutProps {
  readonly header: ReactNode;
  readonly children: ReactNode;
  readonly toolbar?: ReactNode;
  /** Rendered INSTEAD of children when present (after the toolbar). */
  readonly empty?: ReactNode;
}

export function ListLayout(props: ListLayoutProps): ReactNode {
  const containerStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "var(--ui-gap-section)",
    paddingLeft: "var(--ui-space-6)",
    paddingRight: "var(--ui-space-6)",
    paddingTop: "var(--ui-space-8)",
    paddingBottom: "var(--ui-space-12)",
  };
  return (
    <div data-list-layout style={containerStyle}>
      <header data-list-header>{props.header}</header>
      {props.toolbar !== undefined && (
        <div data-list-toolbar className="flex items-center justify-between gap-3">
          {props.toolbar}
        </div>
      )}
      <main data-list-body className="min-w-0 flex-1">
        {props.empty ?? props.children}
      </main>
    </div>
  );
}
