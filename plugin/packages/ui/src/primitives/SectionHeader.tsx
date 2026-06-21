/**
 * SectionHeader — the uppercase eyebrow that introduces a section
 * inside a surface.
 *
 * Iter 59. The audit (plugin/temp/design-system.md §3) found 7
 * variants across 18+ call sites — letter-spacing ranged 0.08em →
 * 0.18em, font-sizes were 11/12/14px, count-chip placement and
 * styling diverged. This primitive collapses all of them: one
 * letter-spacing (--ui-tracking-eyebrow), one color
 * (var(--ui-muted)), one type ramp.
 *
 * Slots:
 *   label   — the eyebrow text (uppercased visually; pass natural-
 *             case strings, the primitive uppercases).
 *   count   — optional numeric count rendered right-aligned, muted.
 *   action  — optional right-aligned link/button ("See all →") for
 *             when the section opens to a deeper view.
 *
 * Sizes:
 *   sm (default)  — 11px label (--ui-text-label). The drawer / card
 *                   internal sections.
 *   md            — 13px label (between label and meta). Page-level
 *                   sections.
 *
 * Does NOT control the gap to the content below. That's the
 * SectionStack's job (iter 60) — keep concerns separate.
 */
import type { CSSProperties, ReactNode } from "react";

export type SectionHeaderSize = "sm" | "md";

export interface SectionHeaderProps {
  readonly label: string;
  readonly count?: number;
  readonly action?: ReactNode;
  readonly size?: SectionHeaderSize;
}

const SIZE_STYLE: Record<SectionHeaderSize, CSSProperties> = {
  sm: {
    fontSize: "var(--ui-text-label)",
    lineHeight: "var(--ui-text-label-leading)",
  },
  md: {
    fontSize: "var(--ui-text-meta)",
    lineHeight: "var(--ui-text-meta-leading)",
  },
};

export function SectionHeader(props: SectionHeaderProps): ReactNode {
  const size: SectionHeaderSize = props.size ?? "sm";
  const labelStyle: CSSProperties = {
    ...SIZE_STYLE[size],
    color: "var(--ui-muted)",
    letterSpacing: "var(--ui-tracking-eyebrow)",
  };
  return (
    <div
      data-section-header
      className="flex items-baseline justify-between gap-3"
    >
      <h3
        className="m-0 font-semibold uppercase"
        style={labelStyle}
      >
        {props.label}
        {props.count !== undefined && (
          <span
            data-section-header-count
            className="ml-2 tabular-nums text-subtle"
            
          >
            {props.count}
          </span>
        )}
      </h3>
      {props.action !== undefined && (
        <div data-section-header-action>{props.action}</div>
      )}
    </div>
  );
}
