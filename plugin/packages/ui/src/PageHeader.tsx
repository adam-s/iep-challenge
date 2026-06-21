/**
 * PageHeader — top-of-page header primitive.
 *
 * Iter 58: extended with three new slots (breadcrumb, leading, chips)
 * so the three surfaces that previously rolled their own headers
 * (StudentDetailPage, ThreadPage, the meetings-sub-page back-links)
 * can compose this primitive instead of forking it.
 *
 * Slot anatomy (top → bottom, left → right):
 *
 *     ┌──────────────────────────────────────────────────┬─────────┐
 *     │ breadcrumb                                       │         │
 *     │ ┌──────┐  eyebrow                                │         │
 *     │ │      │  TITLE (h1)                             │ actions │
 *     │ │ lead │  description                            │         │
 *     │ │ ing  │  chips chips chips                      │         │
 *     │ └──────┘                                         │         │
 *     └──────────────────────────────────────────────────┴─────────┘
 *
 *  - `breadcrumb` (new) — ReactNode rendered ABOVE the eyebrow.
 *    Typically "← Students" style back-link or a Linkbreadcrumb path.
 *  - `leading` (new) — ReactNode rendered as a column to the left
 *    of the title block. Typically an avatar (StudentDetailPage).
 *  - `eyebrow` (existing) — uppercase label above the title.
 *  - `title` (existing, required) — page h1.
 *  - `description` (existing) — sub-line under the title.
 *  - `chips` (new) — ReactNode rendered as a row below the
 *    description. Typically relationship chips, status badges.
 *  - `actions` (existing) — right-aligned slot for CTAs.
 *
 * Backwards-compatible: every existing caller renders identically;
 * new slots are opt-in.
 */
import type { ReactNode } from "react";

export interface PageHeaderProps {
  /** Above the eyebrow (back-link, breadcrumb path). */
  readonly breadcrumb?: ReactNode;
  /** Column to the left of the title block (avatar, icon). */
  readonly leading?: ReactNode;
  /** Uppercase label above the title. */
  readonly eyebrow?: string;
  /** Page h1 (required). */
  readonly title: string;
  /** Sub-line under the title. */
  readonly description?: string;
  /** Row below the description (relationship/status chips). */
  readonly chips?: ReactNode;
  /** Right-aligned slot for CTAs. */
  readonly actions?: ReactNode;
}

export function PageHeader(props: PageHeaderProps): ReactNode {
  return (
    <header
      className="flex flex-col items-start justify-between gap-4 px-5 pt-7 pb-5 md:flex-row md:gap-6 md:px-8 md:pt-10 md:pb-6"
      style={{ borderBottom: "1px solid var(--ui-hairline)" }}
    >
      <div className="flex min-w-0 items-start gap-4">
        {props.leading !== undefined && (
          <div className="shrink-0">{props.leading}</div>
        )}
        <div className="min-w-0">
          {props.breadcrumb !== undefined && (
            <div
              className="mb-2 text-[length:var(--ui-text-label)] font-medium leading-[length:var(--ui-text-label-leading)] text-muted"
              
            >
              {props.breadcrumb}
            </div>
          )}
          {props.eyebrow !== undefined && (
            <div
              className="font-medium uppercase"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-micro)",
                lineHeight: "var(--ui-text-micro-leading)",
                letterSpacing: "var(--ui-tracking-eyebrow)",
              }}
            >
              {props.eyebrow}
            </div>
          )}
          <h1
            className="mt-1 font-semibold text-title md:text-display"
            style={{
              color: "var(--ui-ink)",
              letterSpacing: "var(--ui-tracking-tight)",
            }}
          >
            {props.title}
          </h1>
          {props.description !== undefined && (
            <p
              className="mt-2 max-w-2xl leading-relaxed"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-body)",
              }}
            >
              {props.description}
            </p>
          )}
          {props.chips !== undefined && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {props.chips}
            </div>
          )}
        </div>
      </div>
      {props.actions !== undefined && (
        <div className="w-full md:w-auto md:shrink-0">{props.actions}</div>
      )}
    </header>
  );
}
