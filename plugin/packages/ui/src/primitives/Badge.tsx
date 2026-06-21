/**
 * Badge — inline status pill / count chip.
 *
 * Variants distilled from the iep-app-shells gallery
 * (prototypes/iep-app-shells/src/app/(app)/gallery/badges/page.tsx)
 * plus the actual usage in plugin/. Each variant resolves to a
 * (background, foreground, border) triple via tokens — so a Badge's
 * "warn" color IS the warn token, not a parallel amber.
 *
 *   variant="muted"   → neutral pill (PWN "Draft", quiet states)
 *   variant="accent"  → indigo pill (PWN "Sent", in-progress)
 *   variant="good"    → green pill ("Acknowledged", success states)
 *   variant="warn"    → amber pill (FeedRow unread-count, attention)
 *   variant="danger"  → red pill (failure states)
 *
 *   size="md" (default) → status pills (px-2.5 py-0.5 text-label
 *                          font-medium, with border, rounded-full)
 *   size="xs"            → count chips (px-1.5 py-px text-label, no
 *                          border, tabular-nums, rounded-full)
 *
 * Per D-0033 (variant API shape): named string variants over utility-
 * class slots. Add variants/sizes only when a real consumer needs
 * one; "info" / "sm" are not in current use.
 *
 * Per the design doc's no-debt constraint #5: this Badge is what the
 * PwnSection + SafeguardsSection STATUS_STYLE maps now resolve into.
 * It does NOT subsume the already-extracted chips that have their
 * own component identity:
 *   - MeetingStateChip (typed enum of meeting states with own palette)
 *   - AudienceChip (carries a colored dot + label for an audience)
 *   - Avatar (initials with seeded tone background)
 *   - ParticipantStack (overlapped avatars)
 * Those are domain components, not generic pill containers.
 */
import type {
  CSSProperties,
  HTMLAttributes,
  ReactNode,
} from "react";

/**
 * Iter 77 step 2 (D-0054): visual `appearance` (subtle | solid) and
 * semantic `tone` are separate axes. `variant` is preserved as a
 * legacy alias for the same combo Badge has always rendered (subtle
 * appearance, tone derived from the variant name). New callers
 * should prefer `tone` + (optional) `appearance`; the legacy
 * `variant` keeps existing 12+ call sites working unchanged.
 */
export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warn"
  | "danger"
  | "info";
export type BadgeAppearance = "subtle" | "solid";

/** @deprecated since iter 77 step 2 — prefer `tone` + `appearance`.
 *  Mapping: accent→accent, good→success, warn→warn, danger→danger,
 *  muted→neutral. Removed in a later iter once consumers migrate. */
export type BadgeVariant = "accent" | "good" | "warn" | "danger" | "muted";
export type BadgeSize = "xs" | "md";

export interface BadgeProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "size"> {
  /** Legacy combo prop (subtle appearance + tone from name). */
  readonly variant?: BadgeVariant;
  /** Semantic color. When provided, takes precedence over `variant`. */
  readonly tone?: BadgeTone;
  /** Visual treatment. Defaults to "subtle" — solid is reserved for
   *  high-emphasis states (e.g. unread-count chips). */
  readonly appearance?: BadgeAppearance;
  readonly size?: BadgeSize;
}

const SIZE_CLASS: Record<BadgeSize, string> = {
  xs: "inline-flex items-center px-1.5 py-px text-label tabular-nums",
  md: "inline-flex items-center border px-2.5 py-0.5 text-label font-medium",
};

/** Tone → token triple for `appearance="subtle"`. */
const SUBTLE_STYLE: Record<BadgeTone, CSSProperties> = {
  neutral: {
    background: "var(--ui-canvas-soft-2)",
    color: "var(--ui-ink-soft)",
    borderColor: "var(--ui-hairline-soft)",
  },
  accent: {
    background: "var(--ui-accent-soft)",
    color: "var(--ui-accent-strong)",
    borderColor: "var(--ui-accent-soft-border)",
  },
  success: {
    background: "var(--ui-success-soft)",
    color: "var(--ui-success)",
    borderColor: "var(--ui-success-soft-border)",
  },
  warn: {
    background: "var(--ui-warn-soft)",
    color: "var(--ui-warn)",
    borderColor: "var(--ui-warn-soft-border)",
  },
  danger: {
    background: "var(--ui-danger-soft)",
    color: "var(--ui-danger)",
    borderColor: "var(--ui-danger-soft-border)",
  },
  info: {
    background: "var(--ui-data-soft)",
    color: "var(--ui-data-strong)",
    borderColor: "var(--ui-data-soft-border)",
  },
};

/** Tone → token triple for `appearance="solid"` (saturated fill). */
const SOLID_STYLE: Record<BadgeTone, CSSProperties> = {
  neutral: {
    background: "var(--ui-ink-soft)",
    color: "var(--ui-surface)",
    borderColor: "transparent",
  },
  accent: {
    background: "var(--ui-accent)",
    color: "var(--ui-surface)",
    borderColor: "transparent",
  },
  success: {
    background: "var(--ui-success)",
    color: "var(--ui-surface)",
    borderColor: "transparent",
  },
  warn: {
    background: "var(--ui-warn-strong)",
    color: "var(--ui-surface)",
    borderColor: "transparent",
  },
  danger: {
    background: "var(--ui-danger-strong)",
    color: "var(--ui-surface)",
    borderColor: "transparent",
  },
  info: {
    background: "var(--ui-data-strong)",
    color: "var(--ui-surface)",
    borderColor: "transparent",
  },
};

/** Legacy `variant` → `tone` translation. */
const VARIANT_TO_TONE: Record<BadgeVariant, BadgeTone> = {
  accent: "accent",
  good: "success",
  warn: "warn",
  danger: "danger",
  muted: "neutral",
};

export function Badge(props: BadgeProps): ReactNode {
  const {
    variant,
    tone,
    appearance = "subtle",
    size = "md",
    className,
    style,
    children,
    ...rest
  } = props;
  // tone takes precedence; falls back to variant translation; falls
  // back to neutral (the same default as the legacy variant="muted").
  const resolvedTone: BadgeTone =
    tone ?? (variant !== undefined ? VARIANT_TO_TONE[variant] : "neutral");
  const palette =
    appearance === "solid" ? SOLID_STYLE : SUBTLE_STYLE;
  const composedClass = [SIZE_CLASS[size], className].filter(Boolean).join(" ");
  const composedStyle: CSSProperties = {
    borderRadius: "var(--ui-radius-pill)",
    ...palette[resolvedTone],
    ...style,
  };
  return (
    <span className={composedClass} style={composedStyle} {...rest}>
      {children}
    </span>
  );
}
