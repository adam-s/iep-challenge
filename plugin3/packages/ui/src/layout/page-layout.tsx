/**
 * PageLayout — the content-area layouts a page chooses from.
 *
 * The app *chrome* (rail · top bar · the scrolling content region) is owned by
 * @keystone/app-shell and gives every route the SAME left gutter — so a page's
 * left margin is uniform by construction, not by per-page styling. What
 * legitimately differs page to page is the INNER frame: how wide the column
 * runs and whether there is a right rail. Those are a small, fixed set of
 * archetypes, named here ONCE so a surface composes a layout instead of
 * re-inventing one — and so the margin gate has a single canonical measure per
 * archetype to assert.
 *
 * Deliberately LEFT-ALIGNED, never centered. Centering content inside a
 * variable-width column is precisely what makes margins drift between routes;
 * the variants below differ only in their max measure, not their origin.
 */
import type { CSSProperties, ReactNode } from "react";

export type PageLayoutVariant = "wide" | "detail" | "reading";

/** Max content measure per archetype (px). `undefined` = full content width. */
const MEASURE: Record<PageLayoutVariant, number | undefined> = {
  wide: undefined, // tables · boards · dense lists
  detail: 1080, //    a record + optional right rail
  reading: 720, //    long-form prose · documents · notices
};

export function PageLayout(props: {
  readonly variant?: PageLayoutVariant;
  readonly header?: ReactNode;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
  readonly style?: CSSProperties;
}) {
  const variant = props.variant ?? "detail";
  const maxWidth = MEASURE[variant];

  const body =
    props.aside !== undefined ? (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 300px",
          gap: "1.5rem",
          alignItems: "start",
        }}
      >
        <div style={{ minWidth: 0 }}>{props.children}</div>
        <aside style={{ minWidth: 0 }}>{props.aside}</aside>
      </div>
    ) : (
      props.children
    );

  return (
    <div
      style={{
        display: "grid",
        gap: "1.5rem",
        ...(maxWidth !== undefined ? { maxWidth } : {}),
        ...props.style,
      }}
    >
      {props.header !== undefined ? <header>{props.header}</header> : null}
      {body}
    </div>
  );
}
