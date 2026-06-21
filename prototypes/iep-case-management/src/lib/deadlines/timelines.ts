/**
 * Per-obligation timeline catalog.
 *
 * Each entry is a typed-unit timeline tuple per ADR-0002. The calculator
 * applies the timeline's `unitResolver` over a `DistrictCalendarRegistry`
 * plus optional `StudentContext` adjustments (FIIE absence extension,
 * cumulative-removal counter, ARD recess pause).
 */

import {
  addCalendarDays,
  addSchoolDays,
  addYears,
  nextSchoolYearStart,
  resolveCalendarFor,
  schoolDaysUntilEoy,
  type DistrictCalendarRegistry,
} from "./calendar";

/**
 * OBL-003 — TEC §29.004(a-1) summer rollover trigger. When consent for
 * initial FIE arrives so late in the school year that the normal
 * 45-school-day count would push the deadline past the last
 * instructional day, the alternate schedule applies: report due by
 * June 30 of the consent year; receiving ARD held by the 15th school
 * day of the next school year.
 *
 * Pure decision over the consent date + registry. Extracted so the
 * boundary behavior (34/35/45/46 school days before EOY) is testable.
 */
export type Obl003Branch =
  | { kind: "normal_45_school_days" }
  | {
      kind: "summer_rollover";
      reportDueAt: Date;
      receivingArdDueAt: Date | null;
    };

function june30Of(consent: Date): Date {
  return new Date(Date.UTC(consent.getUTCFullYear(), 5, 30));
}

export function decideObl003Branch(
  consent: Date,
  registry: DistrictCalendarRegistry,
): Obl003Branch {
  const remainingSchoolDays = schoolDaysUntilEoy(consent, registry);
  if (remainingSchoolDays == null) {
    // Outside any school year — the existing addSchoolDays walker will
    // skip summer automatically. No rollover branch needed.
    return { kind: "normal_45_school_days" };
  }
  if (remainingSchoolDays >= 45) {
    return { kind: "normal_45_school_days" };
  }
  // Within 45 school days of EOY — alternate schedule kicks in.
  const nextStart = nextSchoolYearStart(consent, registry);
  const receivingArdDueAt = nextStart
    ? addSchoolDays(nextStart, 15, registry)
    : null;
  return {
    kind: "summer_rollover",
    reportDueAt: june30Of(consent),
    receivingArdDueAt,
  };
}

export type TimelineUnit =
  | "school_days"
  | "calendar_days"
  | "years"
  | "mixed";

export type TimelineTriggerEvent =
  | "consent_received_for_fie"
  | "fie_completed"
  | "ard_held"
  | "iep_in_effect"
  | "removal_day_1"
  | "placement_change"
  | "records_request_received"
  | "rights_transfer_age_minus_1y"
  | "ard_recess_invoked";

export interface StudentTimelineContext {
  /** Days absent during the FIIE window (for OBL-001 absence extension). */
  fiieAbsenceDays?: number;
  /** Cumulative school days of removal in the current school year. */
  cumulativeRemovalDays?: number;
  /** When the ARD recess was invoked, if any (pauses dependent timelines). */
  recessStartedAt?: Date;
  recessEndsAt?: Date;
}

export interface DeadlineComputation {
  oblId: string;
  citation: string;
  trigger: TimelineTriggerEvent;
  unitUsed: TimelineUnit;
  window: number | "before_any_meeting" | "reasonable";
  anchor: Date;
  deadline: Date;
  daysUntil: number;
  alertLevel: "safe" | "approaching" | "imminent" | "overdue";
  notes: string[];
}

export interface ObligationTimeline {
  oblId: string;
  citation: string;
  trigger: TimelineTriggerEvent;
  unit: TimelineUnit;
  window: number | "before_any_meeting" | "reasonable";
  alertWindows: number[]; // calendar days-before to surface alerts
  resolve: (
    anchor: Date,
    registry: DistrictCalendarRegistry,
    studentCtx?: StudentTimelineContext,
  ) => { deadline: Date; notes: string[] };
}

// ---------- the catalog ----------

export const TIMELINE_OBL_001_FIIE: ObligationTimeline = {
  oblId: "OBL-001",
  // Texas operative rule lives at 19 TAC §89.1011(d)(1); TEC §29.004(a) is
  // the statutory authority. Federal floor is 34 CFR §300.301(c) (60 cal days).
  citation: "19 TAC §89.1011(d)(1); TEC §29.004(a); 34 CFR §300.301(c)",
  trigger: "consent_received_for_fie",
  unit: "school_days",
  window: 45,
  alertWindows: [30, 14, 7, 3, 0],
  resolve: (anchor, registry, ctx) => {
    const notes: string[] = [];
    // OBL-003 — TEC §29.004(a-1) summer rollover. Check first; if it
    // fires, the absence extension is moot (the alternate calendar
    // overrides the school-day count).
    const branch = decideObl003Branch(anchor, registry);
    if (branch.kind === "summer_rollover") {
      notes.push(
        "TEC §29.004(a-1) summer rollover: report due by June 30; receiving ARD by 15th school day of next school year.",
      );
      if (branch.receivingArdDueAt) {
        notes.push(
          `Receiving ARD due ${branch.receivingArdDueAt.toISOString().slice(0, 10)}.`,
        );
      }
      // FIIE absence extension is logged in notes (does not shift the
      // June-30 deadline; the alternate calendar already sets the cap).
      if (ctx?.fiieAbsenceDays && ctx.fiieAbsenceDays >= 3) {
        notes.push(
          `${ctx.fiieAbsenceDays} FIIE absence-days noted; rollover already caps deadline at June 30.`,
        );
      }
      return { deadline: branch.reportDueAt, notes };
    }
    let window = 45;
    // 19 TAC §89.1011(d)(1): if a student has been absent on three or more
    // school days during the FIIE window, the deadline "must be extended by
    // a number of school days equal to the number of school days during that
    // period on which the student has been absent." Extension is the FULL
    // absence count (not `absences - 3`); the threshold is ≥3 to trigger.
    if (ctx?.fiieAbsenceDays && ctx.fiieAbsenceDays >= 3) {
      window += ctx.fiieAbsenceDays;
      notes.push(
        `+${ctx.fiieAbsenceDays} school-day(s) extension per 19 TAC §89.1011(d)(1): ${ctx.fiieAbsenceDays} absences in window (≥3 triggers extension by full count)`,
      );
    }
    return { deadline: addSchoolDays(anchor, window, registry), notes };
  },
};

export const TIMELINE_OBL_002_POST_FIE_ARD: ObligationTimeline = {
  oblId: "OBL-002",
  citation: "34 CFR §300.323(c); 19 TAC §89.1011(g)",
  trigger: "fie_completed",
  unit: "calendar_days",
  window: 30,
  alertWindows: [21, 14, 7, 3, 0],
  resolve: (anchor, registry) => {
    const baseline = addCalendarDays(anchor, 30);
    // 19 TAC §89.1011(g) summer carve-out: if the 30th calendar day
    // lands outside any school-year calendar (summer break / gap), the
    // ARD must be held by the 15th school day of the next school year.
    if (resolveCalendarFor(baseline, registry) === null) {
      const nextStart = nextSchoolYearStart(baseline, registry);
      if (nextStart) {
        const rolled = addSchoolDays(nextStart, 15, registry);
        return {
          deadline: rolled,
          notes: [
            "19 TAC §89.1011(g) summer carve-out: 30-day deadline falls outside the school year — ARD due by 15th school day of next school year.",
          ],
        };
      }
    }
    return { deadline: baseline, notes: [] };
  },
};

export const TIMELINE_OBL_004_ANNUAL_ARD: ObligationTimeline = {
  oblId: "OBL-004",
  citation: "34 CFR §300.324(b)(1)",
  trigger: "ard_held",
  unit: "calendar_days",
  window: 365,
  alertWindows: [90, 60, 30, 14, 7, 0],
  resolve: (anchor) => ({
    deadline: addCalendarDays(anchor, 365),
    notes: [],
  }),
};

export const TIMELINE_OBL_005_TRIENNIAL: ObligationTimeline = {
  oblId: "OBL-005",
  // Triennial reeval rule lives only in federal 34 CFR §300.303. 19 TAC §89
  // does NOT add a Texas-specific reeval timeline; §89.1085 (originally cited)
  // is actually the TSBVI/TSD placement section.
  citation: "34 CFR §300.303",
  trigger: "ard_held",
  unit: "years",
  window: 3,
  alertWindows: [180, 90, 60, 30, 14, 0],
  resolve: (anchor) => ({
    deadline: addYears(anchor, 3),
    notes: [],
  }),
};

export const TIMELINE_OBL_007_ARD_NOTICE: ObligationTimeline = {
  oblId: "OBL-007",
  citation: "19 TAC §89.1050(d); 19 TAC §89.1075(h); 34 CFR §300.322",
  trigger: "ard_held",
  unit: "school_days",
  window: 5,
  alertWindows: [5, 3, 1, 0],
  // Inverse: deadline = anchor minus 5 school days. We compute forward from the
  // notice-sent date; the caller anchors with the meeting date to discover
  // when notice was due (subtracts).
  resolve: (anchor, registry) => ({
    // Anchor here is the meeting date; deadline is when notice MUST have been
    // sent by. We approximate by walking backward via addSchoolDays on a
    // negated stride is not supported — so we compute by walking back.
    deadline: walkSchoolDaysBack(anchor, 5, registry),
    notes: ["anchor = meeting date; deadline = latest notice-send date"],
  }),
};

export const TIMELINE_OBL_018_TRANSFER_RIGHTS_NOTICE: ObligationTimeline = {
  oblId: "OBL-018",
  citation: "34 CFR §300.520; TEC §29.017",
  trigger: "rights_transfer_age_minus_1y",
  unit: "years",
  window: 1,
  alertWindows: [365, 180, 90, 30],
  resolve: (anchor) => ({
    deadline: addYears(anchor, 1),
    notes: [],
  }),
};

export const TIMELINE_OBL_019_ARD_RECESS: ObligationTimeline = {
  oblId: "OBL-019",
  // The 10-school-day recess rule lives in §89.1055(p)(1), not §89.1050 as the
  // original obligation document assumed. §89.1055(p)(1) also restricts the
  // recess opportunity to one offer, and carves out danger-to-campus and
  // expellable-offense cases.
  citation: "19 TAC §89.1055(p)(1)",
  trigger: "ard_recess_invoked",
  unit: "school_days",
  window: 10,
  alertWindows: [10, 5, 3, 1, 0],
  resolve: (anchor, registry) => ({
    deadline: addSchoolDays(anchor, 10, registry),
    notes: [],
  }),
};

export const TIMELINE_OBL_047_RECORDS_REQUEST: ObligationTimeline = {
  oblId: "OBL-047",
  citation: "34 CFR §300.613(a)",
  trigger: "records_request_received",
  unit: "calendar_days",
  window: 45,
  alertWindows: [30, 14, 7, 3, 0],
  resolve: (anchor) => ({
    deadline: addCalendarDays(anchor, 45),
    notes: [
      "if an IEP meeting OR due process hearing is scheduled before this date, deadline tightens to before-any-meeting",
    ],
  }),
};

export const TIMELINE_OBL_057_CUMULATIVE_REMOVAL: ObligationTimeline = {
  oblId: "OBL-057",
  citation: "34 CFR §300.530(b)–(c)",
  trigger: "removal_day_1",
  unit: "school_days",
  window: 10,
  alertWindows: [5, 3, 1, 0],
  resolve: (anchor, registry, ctx) => {
    const notes: string[] = [];
    const prior = ctx?.cumulativeRemovalDays ?? 0;
    const remaining = Math.max(0, 10 - prior);
    notes.push(
      `${prior} school-day(s) already removed this year; ${remaining} remaining before manifestation determination is required`,
    );
    return {
      deadline: addSchoolDays(anchor, remaining, registry),
      notes,
    };
  },
};

export const TIMELINE_OBL_058_MANIFESTATION_DET: ObligationTimeline = {
  oblId: "OBL-058",
  citation: "34 CFR §300.530(e)",
  trigger: "placement_change",
  unit: "school_days",
  window: 10,
  alertWindows: [10, 5, 3, 1, 0],
  resolve: (anchor, registry) => ({
    deadline: addSchoolDays(anchor, 10, registry),
    notes: [],
  }),
};

export const TIMELINE_OBL_059_IAES: ObligationTimeline = {
  oblId: "OBL-059",
  citation: "34 CFR §300.530(g)",
  trigger: "placement_change",
  unit: "school_days",
  window: 45,
  alertWindows: [30, 14, 7, 3, 0],
  resolve: (anchor, registry) => ({
    deadline: addSchoolDays(anchor, 45, registry),
    notes: [],
  }),
};

export const ALL_TIMELINES: ObligationTimeline[] = [
  TIMELINE_OBL_001_FIIE,
  TIMELINE_OBL_002_POST_FIE_ARD,
  TIMELINE_OBL_004_ANNUAL_ARD,
  TIMELINE_OBL_005_TRIENNIAL,
  TIMELINE_OBL_007_ARD_NOTICE,
  TIMELINE_OBL_018_TRANSFER_RIGHTS_NOTICE,
  TIMELINE_OBL_019_ARD_RECESS,
  TIMELINE_OBL_047_RECORDS_REQUEST,
  TIMELINE_OBL_057_CUMULATIVE_REMOVAL,
  TIMELINE_OBL_058_MANIFESTATION_DET,
  TIMELINE_OBL_059_IAES,
];

export function getTimeline(oblId: string): ObligationTimeline | null {
  return ALL_TIMELINES.find((t) => t.oblId === oblId) ?? null;
}

// ---------- helpers ----------

function walkSchoolDaysBack(
  anchor: Date,
  n: number,
  registry: DistrictCalendarRegistry,
): Date {
  // The calendar lookup walks forward; we walk backward day-by-day, counting
  // school days, until n is consumed. Identical guard against unbounded loops
  // as addSchoolDays.
  let cursor = new Date(anchor.getTime());
  let counted = 0;
  let walked = 0;
  const limit = 365 * 4;
  while (counted < n) {
    cursor = new Date(cursor.getTime() - 86_400_000);
    walked += 1;
    if (walked > limit) {
      throw new Error(
        `walkSchoolDaysBack: could not find ${n} school days within ${limit} calendar days before ${anchor.toISOString()}`,
      );
    }
    // Inline minimal isSchoolDay logic to avoid an import cycle in tests.
    const dow = cursor.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const iso = cursor.toISOString().slice(0, 10);
    const cal = registry.calendars.find(
      (c) => iso >= c.firstInstructionalDay && iso <= c.lastInstructionalDay,
    );
    if (!cal) continue;
    if (cal.nonInstructionalDates.includes(iso)) continue;
    counted += 1;
  }
  return cursor;
}
