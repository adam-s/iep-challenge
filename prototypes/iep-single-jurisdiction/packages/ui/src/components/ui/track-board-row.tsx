import * as React from "react";
import { RowFrame, type RowStatus } from "./row-frame";

// TrackBoardRow — student-on-an-acuity-board adapter. Thin wrapper
// over RowFrame; this file maps the steward-board slot vocabulary
// (acuity, primarySignal, los, verb) onto RowFrame's neutral slots
// (status, subject, context, timeState, actionLabel). Lifted from
// prototypes/iep-case-management/src/components/primitives.
//
// Slot mapping:
//   status     — acuity (overdue / warning / info / ok)
//   subject    — name
//   context    — identifier (grade · school, or local id)
//   timeState  — `${primarySignal} · ${los}` (LOS optional)
//   action     — verb (defaults to "Open")

export type Acuity = "ok" | "warning" | "overdue" | "info";

const ACUITY_TO_STATUS: Record<Acuity, RowStatus> = {
  ok: "ok",
  warning: "warning",
  overdue: "overdue",
  info: "info",
};

export interface TrackBoardRowProps {
  name: React.ReactNode;
  /** Stable identifier (grade + school, or local id) — folds into context. */
  identifier?: React.ReactNode;
  acuity: Acuity;
  /** The single most-load-bearing signal — folds into the time/state column. */
  primarySignal: React.ReactNode;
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
}: TrackBoardRowProps): React.ReactElement {
  const timeStateParts: React.ReactNode[] = [primarySignal];
  if (los) timeStateParts.push(los);
  return (
    <RowFrame
      status={ACUITY_TO_STATUS[acuity]}
      subject={name}
      context={identifier}
      timeState={
        timeStateParts.length === 1
          ? timeStateParts[0]
          : timeStateParts.reduce<React.ReactNode[]>((acc, part, i) => {
              if (i === 0) return [part];
              acc.push(
                <span key={`sep-${i}`} className="px-1 text-fg-subtle">
                  ·
                </span>,
                part,
              );
              return acc;
            }, [])
      }
      href={href}
      actionLabel={verb}
      className={className}
    />
  );
}
