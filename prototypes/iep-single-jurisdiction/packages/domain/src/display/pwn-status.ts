import type { PwnStatus } from "../pwn";
import type { Tone } from "./tone";

// Staff-audience PWN status → Tone. Both staff apps (admin + case)
// render PWN rows from the same perspective:
//   drafted = needs my attention
//   delivered = out the door, awaiting parent
//   acknowledged = closed
//   unacknowledged_after_window = parent ghosted the portal
//
// Family surfaces use a different mapping (delivered → warning,
// because the parent is the one being asked to act). Those stay
// inlined at the call site so the audience rationale is visible
// next to the rendering.
export const STAFF_PWN_STATUS_INTENT: Record<PwnStatus, Tone> = {
  drafted: "muted",
  delivered: "neutral",
  acknowledged: "success",
  unacknowledged_after_window: "warning",
};
