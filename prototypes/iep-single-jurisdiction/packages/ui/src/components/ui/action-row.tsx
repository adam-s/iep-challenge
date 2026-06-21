import { RowFrame, type RowLinkComponent, type RowStatus } from "./row-frame";

/**
 * Tone vocabulary for action-queue + roster rows. Carried over verbatim
 * from the prototype's `StatusPillTone`. Maps to `RowStatus` (the
 * status-token system: ok / info / warning / overdue / neutral) so
 * RowFrame and the rest of the design system share one chromatic
 * vocabulary downstream.
 *
 * Exported here (not in row-frame) because `RowStatus` is the design
 * system's canonical tone — callers that don't need the queue-flavoured
 * names should reach for `RowStatus` directly.
 */

/**
 * ActionRow — work-queue row adapter.
 * Lifted from prototypes/iep-case-management/src/components/primitives/ActionRow.tsx.
 *
 * Thin adapter over RowFrame. The visual treatment lives in RowFrame;
 * this adapter only decides how an action-queue's data flows into the
 * five row slots (status, subject, context, time/state, action). It
 * owns no pixels of its own.
 *
 * Tone vocabulary mirrors the prototype's `StatusPillTone`. Inlined
 * here rather than imported because the StatusPill primitive itself
 * hasn't been promoted yet (and `@iep/ui/Badge` uses a Radix Themes
 * tone enum with different names).
 */

export type ActionRowTone =
  | "critical"
  | "warning"
  | "ready"
  | "passing"
  | "neutral";

export const TONE_TO_STATUS: Record<ActionRowTone, RowStatus> = {
  critical: "overdue",
  warning: "warning",
  ready: "info",
  passing: "ok",
  neutral: "neutral",
};

export interface ActionRowProps {
  tone: ActionRowTone;
  /** Optional short status label — folded into the context line when
   *  present (e.g. "Annual review · Decision needed"). */
  statusLabel?: string;
  subject: string;
  context?: string;
  timeState?: string;
  href: string;
  actionLabel?: string;
  className?: string;
  linkComponent?: RowLinkComponent;
}

export function ActionRow({
  tone,
  statusLabel,
  subject,
  context,
  timeState,
  href,
  actionLabel,
  className,
  linkComponent,
}: ActionRowProps) {
  const contextLine =
    context && statusLabel
      ? `${context} · ${statusLabel}`
      : (context ?? statusLabel ?? undefined);
  return (
    <RowFrame
      status={TONE_TO_STATUS[tone]}
      subject={subject}
      context={contextLine}
      timeState={timeState}
      href={href}
      actionLabel={actionLabel}
      className={className}
      linkComponent={linkComponent}
    />
  );
}
