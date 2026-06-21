// Domain → presentation-hint mappings shared across staff apps. Lifted
// here when the same enum drives the same rendering in admin + case,
// to remove the drift risk of mirrored app-side helpers. Family-voice
// renderings (different rationale, e.g. "delivered → warning, parent
// owes a response") stay inlined at their call sites — those aren't
// drift risks, they're a different audience.
//
// `Tone` is the rendering vocabulary; consumers map it to whatever
// their UI primitive expects. Keeping it a string-union here means
// `@iep/domain` doesn't depend on any UI package.

export { STAFF_DISCIPLINE_STATE_INTENT } from "./discipline-state";
export { STAFF_PWN_STATUS_INTENT } from "./pwn-status";
export type { Tone } from "./tone";
