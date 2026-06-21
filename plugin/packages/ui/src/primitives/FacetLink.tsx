/**
 * FacetLink — left-rail filter row, URL-driven (iter 80aa.2).
 *
 * Extracted verbatim from FeedPage.tsx's `renderFacetLink` helper
 * (iter 79q), which was called from 3 sites in that file alone and
 * is the canonical shape for any "tone-dot + label + count + active
 * pill" left-rail row that drives URL params instead of React state.
 *
 *   <FacetLink
 *     href="/feed?bucket=action-needed"
 *     active={activeBucket === "action-needed"}
 *     label="Action needed"
 *     count={2}
 *     dotColor="var(--ui-danger)"
 *   />
 *
 * Pairs with CollapsibleCard ("Bucket", "Status", "Kind" headers)
 * for the standard filter rail shape. Differs from FacetItem
 * (checkbox-driven, React-state) by being a real `<a>` that
 * navigates — preserves URL state across reloads + supports
 * middle-click-open.
 */
import type { ReactNode } from "react";
import { Link } from "../Link.js";

export interface FacetLinkProps {
  readonly href: string;
  readonly label: ReactNode;
  /** Hex / CSS-var color for the leading tone dot. */
  readonly dotColor?: string;
  readonly count?: number;
  readonly active?: boolean;
  readonly testId?: string;
}

export function FacetLink(props: FacetLinkProps): ReactNode {
  const active = props.active === true;
  const cls = [
    "flex items-center gap-2 rounded-md px-2 py-1.5 text-body no-underline transition-colors",
    active
      ? "bg-accent-soft text-accent-strong font-semibold"
      : "text-ink-soft font-medium hover:bg-canvas-soft-2",
  ].join(" ");
  return (
    <Link
      href={props.href}
      data-facet-link="true"
      data-active={active ? "true" : undefined}
      {...(props.testId !== undefined
        ? { "data-testid": props.testId }
        : {})}
      className={cls}
    >
      {props.dotColor !== undefined && (
        <span
          className="inline-block h-2 w-2 shrink-0 rounded-full"
          style={{ background: props.dotColor }}
        />
      )}
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
      {props.count !== undefined && props.count > 0 && (
        <span
          className={[
            "shrink-0 text-meta tabular-nums",
            active
              ? "text-accent-strong font-semibold"
              : "text-subtle font-medium",
          ].join(" ")}
        >
          {String(props.count)}
        </span>
      )}
    </Link>
  );
}
