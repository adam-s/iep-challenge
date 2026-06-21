/**
 * Meta — secondary inline text (iter 80aa).
 *
 * Absorbs ~62 inline `style={{ fontSize: var(--ui-text-meta),
 * color: var(--ui-muted | --ui-subtle) }}` blocks across the codebase
 * (FieldList, MailRow, FeedPage, MeetingsWorkspace, IepCaseView, …).
 *
 * Renders text at the `meta` ramp (12px / 16px) in `muted` (default)
 * or `subtle` tone. Renders as `<span>` by default; pass
 * `as="p"` for block-level meta paragraphs.
 *
 * Pair with `<Body>` for full-strength inline copy and `<Eyebrow>`
 * for uppercase micro-labels.
 */
import type { ReactNode } from "react";

export type MetaTone = "muted" | "subtle" | "ink-soft";

export interface MetaProps {
  readonly children: ReactNode;
  readonly tone?: MetaTone;
  readonly as?: "span" | "p" | "div";
  /** Optional extra classes — layout only. */
  readonly className?: string;
}

const TONE_CLASS: Record<MetaTone, string> = {
  muted: "text-muted",
  subtle: "text-subtle",
  "ink-soft": "text-ink-soft",
};

export function Meta(props: MetaProps): ReactNode {
  const Tag = props.as ?? "span";
  const tone = props.tone ?? "muted";
  const cls = ["text-meta", TONE_CLASS[tone], props.className ?? ""]
    .filter(Boolean)
    .join(" ");
  return <Tag className={cls}>{props.children}</Tag>;
}
