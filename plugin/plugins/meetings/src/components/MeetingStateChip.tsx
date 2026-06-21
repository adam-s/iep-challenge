/**
 * MeetingStateChip — colored chip for the ardLifecycle state. Maps
 * each state to a tone aligned with its lifecycle phase:
 *   proposed                  → neutral grey
 *   notice_pending            → amber (awaiting parent)
 *   in_meeting                → indigo (active)
 *   reconciled                → green (consensus)
 *   recess_pending            → amber (clock running)
 *   adjourned_recording*      → blue (paperwork)
 *   forced_implementation     → red (override path)
 *   finalized_locked          → green (done)
 */
import type { ReactNode } from "react";

type Tone = "neutral" | "amber" | "indigo" | "green" | "blue" | "red";

const STATE_TONE: Record<string, Tone> = {
  proposed: "neutral",
  notice_pending: "amber",
  in_meeting: "indigo",
  reconciled: "green",
  recess_pending: "amber",
  adjourned_recording: "blue",
  forced_implementation: "red",
  finalized_locked: "green",
};

const STATE_LABEL: Record<string, string> = {
  proposed: "Proposed",
  notice_pending: "Notice pending",
  in_meeting: "In meeting",
  reconciled: "Reconciled",
  recess_pending: "In recess",
  adjourned_recording: "Recording",
  forced_implementation: "Forced",
  finalized_locked: "Finalized",
};

const STYLES: Record<Tone, { bg: string; fg: string; border: string }> = {
  neutral: { bg: "var(--ui-canvas-soft-2)", fg: "var(--ui-ink-soft)", border: "var(--ui-hairline-soft)" },
  amber: { bg: "var(--ui-warn-soft)", fg: "var(--ui-warn)", border: "var(--ui-warn-soft-border)" },
  indigo: { bg: "var(--ui-accent-soft)", fg: "var(--ui-accent-strong)", border: "var(--ui-accent-soft-border)" },
  green: { bg: "var(--ui-success-soft)", fg: "var(--ui-success)", border: "var(--ui-success-soft-border)" },
  blue: { bg: "var(--ui-data-soft)", fg: "var(--ui-data)", border: "var(--ui-data-soft-border)" },
  red: { bg: "var(--ui-danger-soft)", fg: "var(--ui-danger)", border: "var(--ui-danger-soft-border)" },
};

export interface MeetingStateChipProps {
  state: string;
}

export function MeetingStateChip({ state }: MeetingStateChipProps): ReactNode {
  // Compound dotted states (e.g. "finalized_locked") map directly;
  // parallel-region values like "adjourned_recording:..." collapse to
  // the leading state. Strip everything past the first colon.
  const root = state.split(":")[0] ?? state;
  const tone = STATE_TONE[root] ?? "neutral";
  const s = STYLES[tone];
  const label = STATE_LABEL[root] ?? root;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-label font-medium"
      style={{ background: s.bg, color: s.fg, borderColor: s.border }}
      title={state}
    >
      {label}
    </span>
  );
}
