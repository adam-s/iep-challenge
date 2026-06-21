/**
 * ItemRow — the generic "labeled thing with meta + optional CTA" row.
 *
 * Iter 60. The non-person sibling of PersonRow (iter 59). The audit
 * found 8 inline item-row variants across 19+ call sites
 * (FeedRow, ThreadListRow, MeetingRow, BroadcastsPage row,
 * AuditTrail entry, FactorsList row, MeetingDecisionsList row,
 * paperwork rows). One primitive collapses them.
 *
 * Slots:
 *   leading  — optional icon / chip rendered left of the title
 *              (lucide icon for category, state chip, color dot)
 *   primary  — required title (ReactNode so it can include accent
 *              spans)
 *   secondary — optional meta line beneath the title (MetaList
 *               composable here — e.g. "Sent May 18 · Acknowledged
 *               May 19")
 *   trailing — optional right-aligned slot (state badge, count,
 *              CTA, timestamp)
 *   body     — optional content rendered BENEATH the primary row
 *              (decision body text, message preview)
 *
 * Variants / density / interactivity / `as` story all mirror
 * PersonRow — by design. The two primitives have the same shape;
 * one knows about people, the other doesn't. That symmetry keeps
 * sibling sections in a surface rhyme by construction
 * (composition.md → "Sections within a surface must rhyme").
 */
import type { CSSProperties, ReactNode } from "react";

export type ItemRowVariant = "flat" | "card" | "list";
export type ItemRowDensity = "compact" | "comfortable";
export type ItemRowAs = "div" | "li";

export interface ItemRowProps {
  readonly primary: ReactNode;
  readonly secondary?: ReactNode;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
  readonly body?: ReactNode;
  readonly variant?: ItemRowVariant;
  readonly density?: ItemRowDensity;
  readonly as?: ItemRowAs;
  readonly href?: string;
  readonly onClick?: () => void;
  readonly ariaLabel?: string;
  /** Optional data-* identifier for test selectors. */
  readonly testId?: string;
}

const VARIANT_STYLE: Record<ItemRowVariant, CSSProperties> = {
  flat: {
    background: "transparent",
    border: "none",
    borderRadius: 0,
  },
  card: {
    background: "var(--ui-surface)",
    border: "1px solid var(--ui-hairline)",
    borderRadius: "var(--ui-radius-md)",
  },
  list: {
    background: "transparent",
    border: "none",
    borderTop: "1px solid var(--ui-hairline)",
    borderRadius: 0,
  },
};

const DENSITY_PADDING: Record<ItemRowDensity, string> = {
  compact: "var(--ui-space-2) var(--ui-space-3)",      // 8 12
  comfortable: "var(--ui-space-3) var(--ui-space-4)",   // 12 16
};

export function ItemRow(props: ItemRowProps): ReactNode {
  const variant: ItemRowVariant = props.variant ?? "flat";
  const density: ItemRowDensity = props.density ?? "comfortable";
  const baseStyle: CSSProperties = {
    ...VARIANT_STYLE[variant],
    padding: DENSITY_PADDING[density],
    color: "var(--ui-ink)",
  };
  const inner = (
    <>
      {props.leading !== undefined && (
        <div data-itemrow-leading className="shrink-0">
          {props.leading}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div
          data-itemrow-primary
          className="font-medium leading-tight"
          style={{
            color: "var(--ui-ink)",
            fontSize: "var(--ui-text-body)",
          }}
        >
          {props.primary}
        </div>
        {props.secondary !== undefined && (
          <div
            data-itemrow-secondary
            className="mt-0.5"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-meta)",
              lineHeight: "var(--ui-text-meta-leading)",
            }}
          >
            {props.secondary}
          </div>
        )}
        {props.body !== undefined && (
          <div data-itemrow-body className="mt-2">
            {props.body}
          </div>
        )}
      </div>
      {props.trailing !== undefined && (
        <div
          data-itemrow-trailing
          className="shrink-0 text-right text-muted"
          
        >
          {props.trailing}
        </div>
      )}
    </>
  );
  const className =
    "flex items-center gap-3 transition-colors hover:bg-[var(--ui-canvas-soft)] focus:outline-none focus:ring-2 focus:ring-[var(--ui-focus-ring-color)]";
  const dataAttrs = {
    "data-item-row": props.testId ?? "",
    "data-itemrow-variant": variant,
    "data-itemrow-density": density,
  };
  if (props.href !== undefined) {
    return (
      <a
        href={props.href}
        {...(props.ariaLabel !== undefined ? { "aria-label": props.ariaLabel } : {})}
        className={className}
        style={baseStyle}
        {...dataAttrs}
      >
        {inner}
      </a>
    );
  }
  if (props.onClick !== undefined) {
    return (
      <button
        type="button"
        onClick={props.onClick}
        {...(props.ariaLabel !== undefined ? { "aria-label": props.ariaLabel } : {})}
        className={`${className} text-left`}
        style={baseStyle}
        {...dataAttrs}
      >
        {inner}
      </button>
    );
  }
  const Tag = props.as ?? "div";
  return (
    <Tag className={className} style={baseStyle} {...dataAttrs}>
      {inner}
    </Tag>
  );
}
