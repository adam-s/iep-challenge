/**
 * DetailLayout — header + body + optional sticky footer.
 *
 * Iter 60. The shape every detail surface uses:
 *   - /students/[id]
 *   - /meetings/[id]
 *   - the drawer body (Drawer primitive provides the chrome,
 *     DetailLayout structures the inside)
 *
 * Composes:
 *   header  — PageHeader (with its slot extensions from iter 58)
 *             or a DrawerHeader, etc.
 *   children — usually a SectionStack with sections
 *   footer  — optional sticky CTA region
 *
 * Page gutters:
 *   The horizontal padding here is page-level (gap-block-sized) —
 *   the surface decides one outer inset and DetailLayout enforces
 *   it. The default (px-6 lg:px-12) matches the current StudentDetail
 *   shape; tune via `padding` if a denser context (drawer body)
 *   needs less.
 *
 * Vertical rhythm between header → body → footer is `--ui-gap-block`
 * (40px) — the editorial "between independent blocks" decision.
 */
import type { CSSProperties, ReactNode } from "react";

export type DetailLayoutPadding = "page" | "drawer" | "none";

export interface DetailLayoutProps {
  readonly header: ReactNode;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  /**
   * `page` (default) — generous horizontal gutters for a full page.
   * `drawer`         — tighter gutters for a drawer body context.
   * `none`           — no horizontal padding; the caller handles it.
   */
  readonly padding?: DetailLayoutPadding;
}

const PADDING_STYLE: Record<DetailLayoutPadding, CSSProperties> = {
  page: {
    paddingLeft: "var(--ui-space-6)",
    paddingRight: "var(--ui-space-6)",
  },
  drawer: {
    paddingLeft: "var(--ui-space-4)",
    paddingRight: "var(--ui-space-4)",
  },
  none: {},
};

export function DetailLayout(props: DetailLayoutProps): ReactNode {
  const padding = props.padding ?? "page";
  const containerStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "var(--ui-gap-block)",
    paddingTop: "var(--ui-space-8)",
    paddingBottom: "var(--ui-space-12)",
    ...PADDING_STYLE[padding],
  };
  return (
    <div data-detail-layout data-detail-padding={padding} style={containerStyle}>
      <header data-detail-header>{props.header}</header>
      <main data-detail-body className="min-w-0 flex-1">
        {props.children}
      </main>
      {props.footer !== undefined && (
        <footer data-detail-footer>{props.footer}</footer>
      )}
    </div>
  );
}
