// Shared rendering vocabulary for staff-audience badges. Kept as a
// plain string union so `@iep/domain` stays UI-free; consumers map
// these to whatever their Badge primitive expects.
export type Tone = "muted" | "neutral" | "warning" | "success";
