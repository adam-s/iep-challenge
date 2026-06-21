/**
 * The ONE tone vocabulary for the design system. Every atom that has a "tone"
 * narrows FROM this union (via Exclude/Extract) rather than declaring its own
 * names — so the words mean the same thing everywhere (no `alarm` vs `danger`
 * drift). The tone→className *mapping* stays per-atom on purpose: a chip, a
 * value, a callout box and a stepper dot render the same tone differently, and
 * forcing one shared map would flatten those intentional differences.
 */
export type Tone = "accent" | "success" | "warning" | "danger" | "info" | "neutral";
