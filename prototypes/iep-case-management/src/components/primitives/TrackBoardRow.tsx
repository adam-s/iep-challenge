import { RowFrame, type RowStatus } from "./RowFrame";

/**
 * TrackBoardRow — student-on-an-acuity-board adapter.
 *
 * Thin adapter over RowFrame. Visuals live in RowFrame; this file only
 * decides which DB fields map into the five row slots for a stewardship
 * board (e.g. /, /ards, /discipline).
 *
 * Slot mapping:
 *   status     — acuity (overdue / warning / info / ok)
 *   subject    — student name (preferred name first)
 *   context    — identifier (grade · school) and/or the primary work signal
 *   timeState  — LOS / countdown / scheduled time
 *   action     — verb (defaults to "Open")
 */

export type Acuity = "ok" | "warning" | "overdue" | "info";

const ACUITY_TO_STATUS: Record<Acuity, RowStatus> = {
  ok: "ok",
  warning: "warning",
  overdue: "overdue",
  info: "info",
};

export interface TrackBoardRowProps {
  name: string;
  /** Stable identifier (grade + school, or local id) — folds into context. */
  identifier?: string;
  acuity: Acuity;
  /** The single most-load-bearing signal — folds into context. */
  primarySignal: string;
  /** Length-of-stay timer for the primary signal (e.g. "10d ago"). */
  los?: string;
  href: string;
  verb?: string;
  className?: string;
}

export function TrackBoardRow({
  name,
  identifier,
  acuity,
  primarySignal,
  los,
  href,
  verb,
  className,
}: TrackBoardRowProps) {
  // The "primary signal" for an acuity-board row is, in practice, the time
  // story — "Annual review window closed 5 days ago", "MDR due in 3 days",
  // "Was Sat, Apr 11 (10d ago)". It belongs in the time/state column so it
  // aligns with the deadline / posture in every other row across the app.
  // The work-item label (identifier) is the context line beneath the name.
  const timeParts = [primarySignal, los].filter(
    (s): s is string => typeof s === "string" && s.length > 0,
  );
  return (
    <RowFrame
      status={ACUITY_TO_STATUS[acuity]}
      subject={name}
      context={identifier}
      timeState={timeParts.join(" · ") || undefined}
      href={href}
      actionLabel={verb}
      className={className}
    />
  );
}
