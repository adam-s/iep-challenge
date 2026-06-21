// IEP plugin config section. Federal floor lives in
// apps/host/config/federal.yml; state and district overlays may
// TIGHTEN (lower days) but never loosen the floor. `days` is a
// `c.number().floor()` — the MERGER enforces it (a number floor keeps
// the lower/tighter value and rejects a higher/looser override; see
// merger.ts floorRejectsOverride). resolveTimelinesFromConfig just
// reads the already-merged result, it does NOT itself enforce the floor.
//
// Shape lifted from plugin/plugins/meetings-config/src/schemas.ts
// (the legacy Timeline section, IDEA-grounded). Reuse > reinvent.

import { c, type Infer } from "@plugin/core";

export const iepTimeline = c.object({
  id: c.string().identity().label("Timeline ID"),
  days: c.number().floor().label("Days"),
  clock: c
    .enum(["calendar", "school"])
    .default("calendar")
    .label("Clock kind"),
  citation: c.string().optional().label("Citation"),
  label: c.string().optional().label("Display label"),
});

export const iepSection = c.object({
  timelines: c.list(iepTimeline).merge("keyed").orderable().label("Timelines"),
});

export type IepConfig = Infer<typeof iepSection>;
export type IepTimeline = Infer<typeof iepTimeline>;

// Known timeline ids. Anchor against IDEA Part B; states tighten.
export const TIMELINE_TRANSFER_IN_STOPGAP = "transfer_in_stopgap";
export const TIMELINE_ANNUAL_REVIEW = "annual_review";
export const TIMELINE_TRIENNIAL_REEVALUATION = "triennial_reevaluation";
export const TIMELINE_INITIAL_EVALUATION = "initial_evaluation";
export const TIMELINE_MEETING_NOTICE = "meeting_notice";
export const TIMELINE_PWN_RESPONSE = "pwn_response";

// Fallback floor — used when ctx.config.get("iep") returns undefined
// (no config layer mounted; pure-TS host bootstrap). Kept in sync with
// federal.yml; the YAML is the source of truth at runtime.
export const FEDERAL_TIMELINE_FALLBACK: readonly IepTimeline[] = [
  {
    id: TIMELINE_TRANSFER_IN_STOPGAP,
    days: 30,
    clock: "calendar",
    citation: "34 CFR §300.323(e)",
    label: "30-day comparable-services stopgap",
  },
  {
    id: TIMELINE_ANNUAL_REVIEW,
    days: 365,
    clock: "calendar",
    citation: "34 CFR §300.324(b)(1)(i)",
    label: "Annual IEP review",
  },
  {
    id: TIMELINE_TRIENNIAL_REEVALUATION,
    days: 1095,
    clock: "calendar",
    citation: "34 CFR §300.303(b)(2)",
    label: "Triennial reevaluation",
  },
  {
    id: TIMELINE_INITIAL_EVALUATION,
    days: 60,
    clock: "calendar",
    citation: "34 CFR §300.301(c)(1)(i)",
    label: "Initial evaluation",
  },
  {
    id: TIMELINE_MEETING_NOTICE,
    days: 5,
    clock: "school",
    citation: "34 CFR §300.322",
    label: "Meeting notice lead",
  },
  {
    id: TIMELINE_PWN_RESPONSE,
    days: 10,
    clock: "calendar",
    citation: "34 CFR §300.503",
    label: "Parent response to PWN",
  },
];
