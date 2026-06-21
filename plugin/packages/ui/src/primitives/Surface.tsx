/**
 * Surface — atomic bordered box (iter 80aa.2).
 *
 * Absorbs the ~60 inline `style={{ background: var(--ui-surface),
 * borderColor: var(--ui-hairline), borderRadius: var(--ui-radius-md) }}`
 * blocks scattered across the codebase. The "bordered card" recipe
 * is the single most common inline-style pattern.
 *
 * Difference from `<Card>`: Card wraps Surface and adds a header
 * affordance (title + actions). Surface is the bare box with no
 * structural assumptions — useful for ad-hoc bordered sections, form
 * subcards, callout chassis, etc.
 *
 *   <Surface padding="md">…</Surface>
 *   <Surface variant="raised" padding="lg">…</Surface>
 *
 * Variants:
 *   - "card"   (default): bg-surface + border-hairline + rounded-md
 *   - "raised": bg-surface + border-hairline + rounded-md + shadow
 *   - "flat":   bg-canvas-soft + no border + rounded-md
 *
 * Padding axis: "none" | "sm" (p-2) | "md" (p-3) | "lg" (p-4).
 */
import type { ReactNode } from "react";

export type SurfaceVariant = "card" | "raised" | "flat";
export type SurfacePadding = "none" | "sm" | "md" | "lg";

export interface SurfaceProps {
  readonly children: ReactNode;
  readonly variant?: SurfaceVariant;
  readonly padding?: SurfacePadding;
  readonly as?: "div" | "section" | "article" | "aside";
  readonly className?: string;
}

const VARIANT_CLASS: Record<SurfaceVariant, string> = {
  card: "bg-surface border border-hairline rounded-md",
  raised: "bg-surface border border-hairline rounded-md shadow-sm",
  flat: "bg-canvas-soft rounded-md",
};

const PADDING_CLASS: Record<SurfacePadding, string> = {
  none: "",
  sm: "p-2",
  md: "p-3",
  lg: "p-4",
};

export function Surface(props: SurfaceProps): ReactNode {
  const Tag = props.as ?? "div";
  const variant = props.variant ?? "card";
  const padding = props.padding ?? "none";
  const cls = [
    VARIANT_CLASS[variant],
    PADDING_CLASS[padding],
    props.className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return <Tag className={cls}>{props.children}</Tag>;
}
