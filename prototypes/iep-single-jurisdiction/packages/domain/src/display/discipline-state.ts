import type { DisciplineState } from "../discipline";
import type { Tone } from "./tone";

// Staff-audience (admin + case_manager) discipline-state → Tone.
// Family surfaces don't render discipline state at all; the family
// hears about discipline events through PWN.
export const STAFF_DISCIPLINE_STATE_INTENT: Record<DisciplineState, Tone> = {
  regular_placement: "muted",
  tracking_with_services: "neutral",
  iaes_placement: "warning",
  stay_put_in_iaes: "warning",
  reentry_decision: "neutral",
  resolved_placement: "success",
};
