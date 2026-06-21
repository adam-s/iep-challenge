/**
 * Eyebrow — uppercase, letter-spaced micro-label (iter 80aa).
 *
 * Absorbs the ~12 ad-hoc inline-style + arbitrary-Tailwind eyebrow
 * patterns scattered across the codebase (PwnSection, ConsentSection,
 * SectionHeader, MailGroupHeader, MeetingsWorkspace, ConversationPage,
 * SlotPicker, ReachConsensusButton, SchedulePage, DecisionComposer,
 * TodayWorkspace, StudentsWorkspace).
 *
 * Single source of truth for the eyebrow recipe:
 *   text-label (11px / 14px from @theme)
 *   tracking-eyebrow (0.12em from --ui-tracking-eyebrow)
 *   uppercase
 *   font-semibold (600)
 *   text-muted (default) | text-sidebar-muted | text-accent-strong
 *
 * Renders as a `<span>` by default; pass `as="div"` or `as="h3"` if
 * the eyebrow IS the heading.
 */
import type { ReactNode } from "react";

export type EyebrowTone = "muted" | "sidebar" | "accent";

export interface EyebrowProps {
  readonly children: ReactNode;
  readonly tone?: EyebrowTone;
  readonly as?: "span" | "div" | "h2" | "h3" | "h4" | "p";
  /** Optional extra classes — for layout only (margin, padding,
   *  flex). Typography props are owned by this primitive. */
  readonly className?: string;
}

const TONE_CLASS: Record<EyebrowTone, string> = {
  muted: "text-muted",
  sidebar: "text-sidebar-muted",
  accent: "text-accent-strong",
};

export function Eyebrow(props: EyebrowProps): ReactNode {
  const Tag = props.as ?? "span";
  const tone = props.tone ?? "muted";
  const cls = [
    "text-label",
    "tracking-eyebrow",
    "uppercase",
    "font-semibold",
    TONE_CLASS[tone],
    props.className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return <Tag className={cls}>{props.children}</Tag>;
}
