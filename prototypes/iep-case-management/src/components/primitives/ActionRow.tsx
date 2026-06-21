import { RowFrame, type RowStatus } from "./RowFrame";
import type { StatusPillTone } from "./StatusPill";

/**
 * ActionRow — work-queue row adapter.
 *
 * This is a thin adapter over RowFrame. The visual treatment lives in
 * RowFrame; this file only decides how an action-queue's data flows into the
 * five row slots (status, subject, context, time/state, action). It owns no
 * pixels of its own.
 *
 * Slot mapping for an action queue:
 *   status     — urgency band of the work item (overdue / warning / info / ok)
 *   subject    — the work item or student name (single line, Body strong)
 *   context    — what kind / scope (e.g. "PWN · Placement", "Annual review")
 *   timeState  — the deadline or scheduled time
 *   action     — the next verb (defaults to "Open")
 */

export type ActionRowTone = StatusPillTone;

const TONE_TO_STATUS: Record<ActionRowTone, RowStatus> = {
  critical: "overdue",
  warning: "warning",
  ready: "info",
  passing: "ok",
  neutral: "neutral",
};

export interface ActionRowProps {
  tone: ActionRowTone;
  /** Optional short status label — folded into context line when present. */
  statusLabel?: string;
  subject: string;
  context?: string;
  timeState?: string;
  href: string;
  actionLabel?: string;
  /** Deprecated — kept for source compatibility while routes migrate. The
   *  one row frame renders the same on every surface. */
  layout?: "queue" | "stacked";
  className?: string;
}

export function ActionRow({
  tone,
  statusLabel,
  subject,
  context,
  timeState,
  href,
  actionLabel,
  layout: _layout,
  className,
}: ActionRowProps) {
  void _layout;
  const contextLine =
    context && statusLabel
      ? `${context} · ${statusLabel}`
      : context ?? statusLabel ?? undefined;
  return (
    <RowFrame
      status={TONE_TO_STATUS[tone]}
      subject={subject}
      context={contextLine}
      timeState={timeState}
      href={href}
      actionLabel={actionLabel}
      className={className}
    />
  );
}
