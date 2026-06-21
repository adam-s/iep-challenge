/**
 * Body — default reading-strength text (iter 80aa).
 *
 * Absorbs ~33 inline `style={{ fontSize: var(--ui-text-body),
 * color: var(--ui-ink | --ui-ink-soft) }}` blocks. The opinionated
 * weights (400 default, 500 for emphasized rows, 600 for unread/
 * selected) absorb the remaining typographic variants used across
 * MailRow, FacetItem, FolderItem, list rows, etc.
 *
 * Pair with `<Meta>` (12px secondary) and `<Eyebrow>` (uppercase
 * micro).
 */
import type { ReactNode } from "react";

export type BodyTone = "ink" | "ink-soft";
export type BodyWeight = 400 | 500 | 600;

export interface BodyProps {
  readonly children: ReactNode;
  readonly tone?: BodyTone;
  readonly weight?: BodyWeight;
  readonly as?: "span" | "p" | "div";
  readonly className?: string;
}

const TONE_CLASS: Record<BodyTone, string> = {
  ink: "text-ink",
  "ink-soft": "text-ink-soft",
};

const WEIGHT_CLASS: Record<BodyWeight, string> = {
  400: "font-normal",
  500: "font-medium",
  600: "font-semibold",
};

export function Body(props: BodyProps): ReactNode {
  const Tag = props.as ?? "span";
  const tone = props.tone ?? "ink";
  const weight = props.weight ?? 400;
  const cls = [
    "text-body",
    TONE_CLASS[tone],
    WEIGHT_CLASS[weight],
    props.className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return <Tag className={cls}>{props.children}</Tag>;
}
