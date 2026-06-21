/**
 * PersonRow — the atomic "a person in a list" primitive.
 *
 * Iter 59. The audit (plugin/temp/design-system.md §3) found 5
 * distinct person-row variants across 14+ call sites. This primitive
 * collapses all of them into one slotted component:
 *
 *   avatar — auto, from person.id (FNV-1a deterministic color via
 *            avatarColorFor + initials via initialsOf)
 *   leading — optional left-of-avatar slot (status dot for
 *             sub-timelines, indent rail)
 *   primary  — person.displayName
 *   secondary — person.role (when present)
 *   trailing — optional right-aligned slot (timestamp, chip, CTA,
 *              status text)
 *   body     — optional content rendered BENEATH the primary row
 *              (decision body text, message preview)
 *
 * Variants:
 *   variant="flat"  (default) — no border, light padding. Use inside
 *                                 lists that have their own container.
 *   variant="card"             — rounded border + surface bg. Use as
 *                                 a standalone card (sub-timeline rows).
 *   variant="list"             — divider-on-top, no rounded corners.
 *                                 Use in dense list pages.
 *
 * Density:
 *   density="comfortable" (default) — gap-related (12px) padding.
 *   density="compact"               — gap-tight (8px) padding.
 *
 * Interactivity:
 *   - Pass href to render as <a>.
 *   - Pass onClick to render as <button>.
 *   - Otherwise renders as <div> (or <li> via the as prop).
 *
 * Sizing:
 *   The avatar size is derived from density (28px comfortable,
 *   24px compact). Pass avatarSize to override for ceremonial
 *   contexts (drawer headers etc.).
 */
import type { CSSProperties, ReactNode } from "react";
import { avatarColorFor, initialsOf } from "../PersonaChip.js";

export interface PersonRowPerson {
  readonly id: string;
  readonly displayName: string;
  readonly role?: string | null;
}

export type PersonRowVariant = "flat" | "card" | "list";
export type PersonRowDensity = "compact" | "comfortable";
export type PersonRowAs = "div" | "li";

export interface PersonRowProps {
  readonly person: PersonRowPerson;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
  readonly body?: ReactNode;
  readonly variant?: PersonRowVariant;
  readonly density?: PersonRowDensity;
  readonly avatarSize?: number;
  readonly as?: PersonRowAs;
  readonly href?: string;
  readonly onClick?: () => void;
  readonly ariaLabel?: string;
  /** Optional data-* identifier for test selectors. */
  readonly testId?: string;
}

const VARIANT_STYLE: Record<PersonRowVariant, CSSProperties> = {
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

const DENSITY_PADDING: Record<PersonRowDensity, string> = {
  compact: "var(--ui-space-2) var(--ui-space-3)",      // 8 12
  comfortable: "var(--ui-space-3) var(--ui-space-3)",   // 12 12
};

const DENSITY_AVATAR_SIZE: Record<PersonRowDensity, number> = {
  compact: 24,
  comfortable: 28,
};

export function PersonRow(props: PersonRowProps): ReactNode {
  const variant: PersonRowVariant = props.variant ?? "flat";
  const density: PersonRowDensity = props.density ?? "comfortable";
  const avatarSize = props.avatarSize ?? DENSITY_AVATAR_SIZE[density];
  const { bg, fg } = avatarColorFor(props.person.id);

  const baseStyle: CSSProperties = {
    ...VARIANT_STYLE[variant],
    padding: DENSITY_PADDING[density],
    color: "var(--ui-ink)",
  };

  const inner = (
    <>
      {props.leading !== undefined && (
        <div data-personrow-leading className="shrink-0">
          {props.leading}
        </div>
      )}
      <span
        aria-hidden
        className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
        style={{
          width: avatarSize,
          height: avatarSize,
          background: bg,
          color: fg,
          fontSize: Math.max(10, Math.round(avatarSize * 0.4)),
          lineHeight: 1,
        }}
      >
        {initialsOf(props.person.displayName)}
      </span>
      <div className="min-w-0 flex-1">
        <div
          data-personrow-primary
          className="font-medium leading-tight"
          style={{
            color: "var(--ui-ink)",
            fontSize: "var(--ui-text-body)",
          }}
        >
          {props.person.displayName}
        </div>
        {props.person.role !== undefined && props.person.role !== null && (
          <div
            data-personrow-secondary
            className="mt-0.5"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-meta)",
              lineHeight: 1.35,
            }}
          >
            {props.person.role}
          </div>
        )}
        {props.body !== undefined && (
          <div data-personrow-body className="mt-2">
            {props.body}
          </div>
        )}
      </div>
      {props.trailing !== undefined && (
        <div
          data-personrow-trailing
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
    "data-person-row": props.testId ?? props.person.id,
    "data-personrow-variant": variant,
    "data-personrow-density": density,
  };

  if (props.href !== undefined) {
    return (
      <a
        href={props.href}
        aria-label={props.ariaLabel ?? props.person.displayName}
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
        aria-label={props.ariaLabel ?? props.person.displayName}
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
