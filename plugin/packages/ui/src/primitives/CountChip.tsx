/**
 * CountChip — tabular-num count pill (iter 80aa).
 *
 * Absorbs the ad-hoc `font-mono` or `tabular-nums` + small muted
 * text patterns used to render counts next to labels
 * (CollapsibleCard's "Decisions · 3", folder count, facet count,
 * section count, etc).
 *
 * Always renders the number in `tabular-nums` so columns of counts
 * align. Two tones map to the muted/subtle text palette.
 *
 * Smaller-and-quieter than `<Badge variant="muted" size="xs">` —
 * Badge has a background; CountChip is just text.
 */
import type { ReactNode } from "react";

export type CountChipTone = "muted" | "subtle" | "accent";

export interface CountChipProps {
  readonly value: number;
  readonly tone?: CountChipTone;
  /** Render the leading separator (e.g. " · 3"). */
  readonly separator?: boolean;
  readonly className?: string;
}

const TONE_CLASS: Record<CountChipTone, string> = {
  muted: "text-muted",
  subtle: "text-subtle",
  accent: "text-accent-strong",
};

export function CountChip(props: CountChipProps): ReactNode {
  const tone = props.tone ?? "subtle";
  const cls = [
    "text-meta",
    "tabular-nums",
    "font-medium",
    TONE_CLASS[tone],
    props.className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  if (props.separator === true) {
    return <span className={cls}>· {String(props.value)}</span>;
  }
  return <span className={cls}>{String(props.value)}</span>;
}
