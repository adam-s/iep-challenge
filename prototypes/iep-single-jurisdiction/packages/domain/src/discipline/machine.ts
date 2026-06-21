// Discipline lifecycle — per-student-per-school-year cumulative state.
// Pure functions, no I/O. Per ADR-0005 the discipline machine is
// distinct from the ARD machine but interlocks at the manifestation-
// determination ARD subtype.
//
// The six states reflect the legal regime:
//
//   regular_placement
//     │
//     │ REMOVAL_INCIDENT
//     │   crosses 10-day cumulative threshold OR pattern flagged
//     │   → tracking_with_services
//     │   special-circumstances (weapon / drug / SBI)
//     │   → iaes_placement
//     │   otherwise (under threshold, no pattern)
//     │   → regular_placement (self-loop with updated context)
//     │
//     ▼
//   tracking_with_services
//     │ §300.530(c) services apply from day 11
//     │ manifestation_determination_ard scheduled within 10 school days
//     │ MANIFESTATION_HELD
//     │   is_manifestation → regular_placement (FBA/BIP path)
//     │   is_not_manifestation → tracking_with_services (services continue)
//     │
//   iaes_placement (max 45 school days per OBL-059)
//     │ APPEAL_FILED → stay_put_in_iaes
//     │ IAES_END → reentry_decision
//     │
//   stay_put_in_iaes (Honig v. Doe; §300.533)
//     │ DECISION_RENDERED → resolved_placement
//     │
//   reentry_decision (transient — ARD decides next placement)
//     │ DECISION_RENDERED → resolved_placement
//     │
//   resolved_placement (terminal for this school year's cycle)
//
// The cumulative day counter resets per school year per federal
// regulation; cross-year patterns are not the §300.530(d) test.

import {
  CUMULATIVE_REMOVAL_THRESHOLD_DAYS,
  IAES_MAX_SCHOOL_DAYS,
  MANIFESTATION_DEADLINE_SCHOOL_DAYS,
  computeIaesEndDate,
  computeManifestationDeadline,
  crossesCumulativeThreshold,
} from "./thresholds";
import type { DistrictCalendarRegistry } from "../deadlines/calendar";
import type { Machine, MachineDeps } from "../machine";

export const DISCIPLINE_STATE_ORDER = [
  "regular_placement",
  "tracking_with_services",
  "iaes_placement",
  "stay_put_in_iaes",
  "reentry_decision",
  "resolved_placement",
] as const;

export type DisciplineState = (typeof DISCIPLINE_STATE_ORDER)[number];

/** §300.530(d) — pattern-detection signal. Multiple of these together
 *  flag the case to the ARD; the ARD makes the call. */
export interface RemovalIncident {
  /** ISO date of the incident. */
  at: string;
  /** School-day duration of the removal. */
  durationDays: number;
  /** Free-form reason; used for pattern-detection text comparison and
   *  audit. */
  reason: string;
  /** §300.530(g) — weapon, drugs, or serious bodily injury. */
  specialCircumstance: boolean;
  /** Pattern-detection inputs (§300.530(d)) — set when the case
   *  manager records the incident. Pure flags; the ARD decides. */
  similarBehavior?: boolean;
  similarCircumstances?: boolean;
  proximityToOthers?: "within_30_days" | "within_90_days" | "longer";
}

export interface DisciplineContext {
  studentId: string;
  /** e.g. "2025-2026" — cumulative state resets per school year. */
  schoolYear: string;
  cumulativeRemovalDays: number;
  removalIncidents: ReadonlyArray<RemovalIncident>;
  /** Set when cumulative > 10 OR pattern signals fire. Flag, not decision. */
  patternFlagged: boolean;
  /** Set when entering `tracking_with_services`; the ARD must convene
   *  by this date per OBL-058. */
  manifestationDeadline: string | null;
  /** Captured when the manifestation ARD records its determination. */
  manifestationOutcome:
    | "is_manifestation"
    | "is_not_manifestation"
    | null;
  /** Set on entry to `iaes_placement`. */
  iaesStartedAt: string | null;
  iaesEndsAt: string | null;
  /** Set when an appeal is filed during IAES; activates stay-put. */
  appealFiledAt: string | null;
  /** §300.534 pre-eligibility branch — LEA had "knowledge of
   *  disability" at the time of the incident. Causes the machine to
   *  apply §300.530 protections even without a current IEP. */
  suspectedDisability: boolean;
}

export interface DisciplineSnapshot {
  state: DisciplineState;
  context: DisciplineContext;
}

export type DisciplineEvent =
  | {
      type: "REMOVAL_INCIDENT";
      at: string;
      incident: RemovalIncident;
    }
  | {
      type: "MANIFESTATION_HELD";
      at: string;
      outcome: "is_manifestation" | "is_not_manifestation";
    }
  | { type: "APPEAL_FILED"; at: string }
  | { type: "IAES_END"; at: string }
  | { type: "DECISION_RENDERED"; at: string; placementOutcome: string };

export type DisciplineTransitionResult =
  | { ok: true; snapshot: DisciplineSnapshot }
  | { ok: false; reason: string };

/** Construct an initial discipline snapshot for a (student, school-year)
 *  pair. The case manager should call this once at the start of the
 *  school year (or on first removal incident) and persist the snapshot. */
export function initialDisciplineSnapshot(
  studentId: string,
  schoolYear: string,
  opts: { suspectedDisability?: boolean } = {},
): DisciplineSnapshot {
  return {
    state: "regular_placement",
    context: {
      studentId,
      schoolYear,
      cumulativeRemovalDays: 0,
      removalIncidents: [],
      patternFlagged: false,
      manifestationDeadline: null,
      manifestationOutcome: null,
      iaesStartedAt: null,
      iaesEndsAt: null,
      appealFiledAt: null,
      suspectedDisability: opts.suspectedDisability ?? false,
    },
  };
}

/** §300.530(d) — flag (don't decide) when cumulative > 10 OR multiple
 *  incidents in proximity OR similar behavior across incidents. Returns
 *  true if the case should be flagged for ARD review. The ARD makes the
 *  actual pattern call; this is the surfacing signal. */
function patternSignals(
  cumulativeDays: number,
  incidents: ReadonlyArray<RemovalIncident>,
): boolean {
  if (cumulativeDays > CUMULATIVE_REMOVAL_THRESHOLD_DAYS) return true;
  // Multiple incidents within 30 days of each other.
  const withinThirty = incidents.filter(
    (i) => i.proximityToOthers === "within_30_days",
  );
  if (withinThirty.length >= 2) return true;
  // Two or more incidents share similar behavior + circumstances.
  const similar = incidents.filter(
    (i) => i.similarBehavior === true && i.similarCircumstances === true,
  );
  if (similar.length >= 2) return true;
  return false;
}

export function nextDisciplineState(
  snapshot: DisciplineSnapshot,
  event: DisciplineEvent,
  registry: DistrictCalendarRegistry,
): DisciplineTransitionResult {
  const { state, context } = snapshot;

  switch (event.type) {
    case "REMOVAL_INCIDENT": {
      // Removal events only land while a case is open. Terminal states
      // reject — the next school year gets a fresh snapshot.
      if (state === "resolved_placement") {
        return {
          ok: false,
          reason:
            "Discipline case is resolved for this school year; a new incident starts a fresh cycle.",
        };
      }
      const incidents = [...context.removalIncidents, event.incident];
      const cumulativeRemovalDays =
        context.cumulativeRemovalDays + event.incident.durationDays;
      const patternFlagged = patternSignals(
        cumulativeRemovalDays,
        incidents,
      );

      // §300.530(g) — special circumstances route directly to IAES
      // regardless of cumulative threshold or manifestation. Caps at
      // 45 school days per OBL-059.
      if (event.incident.specialCircumstance) {
        const iaesStart = new Date(event.at);
        const iaesEnd = computeIaesEndDate(iaesStart, registry);
        return {
          ok: true,
          snapshot: {
            state: "iaes_placement",
            context: {
              ...context,
              removalIncidents: incidents,
              cumulativeRemovalDays,
              patternFlagged,
              iaesStartedAt: event.at,
              iaesEndsAt: iaesEnd.toISOString(),
            },
          },
        };
      }

      // Cumulative threshold crossing OR pattern flag → tracking_with_services.
      // OBL-058 — manifestation determination must occur within 10
      // school days of the placement-change decision; we compute the
      // deadline at the moment we enter tracking.
      const crosses = crossesCumulativeThreshold(
        context.cumulativeRemovalDays,
        event.incident.durationDays,
      );
      if (crosses || patternFlagged) {
        const decisionAt = new Date(event.at);
        const deadline = computeManifestationDeadline(decisionAt, registry);
        return {
          ok: true,
          snapshot: {
            state: "tracking_with_services",
            context: {
              ...context,
              removalIncidents: incidents,
              cumulativeRemovalDays,
              patternFlagged: true,
              manifestationDeadline: deadline.toISOString(),
            },
          },
        };
      }

      // Under threshold, no pattern — self-loop with updated context.
      return {
        ok: true,
        snapshot: {
          state,
          context: {
            ...context,
            removalIncidents: incidents,
            cumulativeRemovalDays,
            patternFlagged,
          },
        },
      };
    }

    case "MANIFESTATION_HELD": {
      if (state !== "tracking_with_services") {
        return {
          ok: false,
          reason: `Manifestation determination only meaningful from \`tracking_with_services\` (current state: \`${state}\`).`,
        };
      }
      if (event.outcome === "is_manifestation") {
        // The team finds the behavior IS a manifestation — return to
        // placement with FBA/BIP review (which the ARD machine
        // handles separately). Pattern flag stays so the surfacing
        // signal doesn't disappear from the audit.
        return {
          ok: true,
          snapshot: {
            state: "regular_placement",
            context: {
              ...context,
              manifestationOutcome: "is_manifestation",
            },
          },
        };
      }
      // Not a manifestation: disciplinary action proceeds; §300.530(c)
      // services continue. State stays tracking_with_services — the
      // case manager can record additional incidents that will keep
      // the cumulative running until the school-year reset.
      return {
        ok: true,
        snapshot: {
          state: "tracking_with_services",
          context: {
            ...context,
            manifestationOutcome: "is_not_manifestation",
          },
        },
      };
    }

    case "APPEAL_FILED": {
      if (state !== "iaes_placement") {
        return {
          ok: false,
          reason: `Appeal only triggers stay-put from \`iaes_placement\` (current state: \`${state}\`).`,
        };
      }
      return {
        ok: true,
        snapshot: {
          state: "stay_put_in_iaes",
          context: {
            ...context,
            appealFiledAt: event.at,
          },
        },
      };
    }

    case "IAES_END": {
      if (state !== "iaes_placement") {
        return {
          ok: false,
          reason: `IAES_END only valid from \`iaes_placement\` (current state: \`${state}\`). Stay-put overrides IAES expiration; only DECISION_RENDERED ends stay-put.`,
        };
      }
      return {
        ok: true,
        snapshot: {
          state: "reentry_decision",
          context,
        },
      };
    }

    case "DECISION_RENDERED": {
      if (state !== "stay_put_in_iaes" && state !== "reentry_decision") {
        return {
          ok: false,
          reason: `Placement decision only meaningful from \`stay_put_in_iaes\` or \`reentry_decision\` (current state: \`${state}\`).`,
        };
      }
      return {
        ok: true,
        snapshot: {
          state: "resolved_placement",
          context,
        },
      };
    }
  }
}

/** Replay a sequence of events from an initial snapshot. Used by the
 *  forensic-replay path; tests use it to drive scenarios. */
export function replayDisciplineEvents(
  initial: DisciplineSnapshot,
  events: ReadonlyArray<DisciplineEvent>,
  registry: DistrictCalendarRegistry,
): DisciplineTransitionResult {
  let snapshot = initial;
  for (const event of events) {
    const result = nextDisciplineState(snapshot, event, registry);
    if (!result.ok) return result;
    snapshot = result.snapshot;
  }
  return { ok: true, snapshot };
}

export const DISCIPLINE_STATE_LABEL: Record<DisciplineState, string> = {
  regular_placement: "Regular placement",
  tracking_with_services: "Tracking with services (day 11+)",
  iaes_placement: "Interim alternative educational setting",
  stay_put_in_iaes: "Stay-put in IAES (appeal pending)",
  reentry_decision: "Re-entry decision pending",
  resolved_placement: "Resolved placement",
};

/** School-year string for a date. July 1 is the boundary: an incident
 *  on 2026-05-14 belongs to "2025-2026"; one on 2026-08-15 to
 *  "2026-2027". Matches the seed + actions convention. */
export function schoolYearFor(dateIso: string): string {
  const d = new Date(`${dateIso.slice(0, 10)}T00:00:00Z`);
  const month = d.getUTCMonth() + 1;
  const year = d.getUTCFullYear();
  if (month >= 7) return `${year}-${year + 1}`;
  return `${year - 1}-${year}`;
}

/** Row shape on `discipline_incidents` — minimal slice the helper
 *  needs to fold incidents through the machine. The full table row
 *  has more columns; this is the contract for computing currentState. */
export interface DisciplineIncidentRow {
  incidentDate: string | Date;
  durationSchoolDays: number;
  reason: string;
  specialCircumstance?: boolean;
  similarBehaviorFlag?: boolean;
  similarCircumstancesFlag?: boolean;
  /** Optional manifestation determination outcome paired with this
   *  incident, when the row's MDR has been signed. */
  manifestationOutcome?:
    | "is_manifestation"
    | "is_not_manifestation"
    | null;
}

/** Bucket persisted incidents by student for the named school year and
 *  fold each bucket through the machine. Returns a map of studentId →
 *  current `DisciplineState`. Only students with at least one incident
 *  in `schoolYear` appear in the result — students at the default
 *  `regular_placement` with no incidents on file are deliberately
 *  absent (they're not "in" the discipline queue). Pages and the
 *  harness derive layer both call this to surface the same state. */
export function disciplineStateByStudentFor(
  schoolYear: string,
  incidents: ReadonlyArray<DisciplineIncidentRow & { studentId: string; schoolYear: string }>,
  registry: DistrictCalendarRegistry,
): Map<string, DisciplineState> {
  const buckets = new Map<
    string,
    Array<DisciplineIncidentRow & { studentId: string; schoolYear: string }>
  >();
  for (const i of incidents) {
    if (i.schoolYear !== schoolYear) continue;
    const arr = buckets.get(i.studentId) ?? [];
    arr.push(i);
    buckets.set(i.studentId, arr);
  }
  const out = new Map<string, DisciplineState>();
  for (const [sid, yearIncidents] of buckets) {
    const snap = currentDisciplineSnapshot(
      sid,
      schoolYear,
      yearIncidents,
      registry,
    );
    out.set(sid, snap.state);
  }
  return out;
}

/* ============================================================================
 * Machine adapter — see packages/domain/src/machine.ts for the contract.
 * ========================================================================== */

export interface DisciplineInit {
  studentId: string;
  schoolYear: string;
  suspectedDisability?: boolean;
}

export const disciplineMachine: Machine<
  DisciplineSnapshot,
  DisciplineEvent,
  DisciplineInit
> = {
  id: "discipline",
  label: "Discipline lifecycle",
  stateOrder: DISCIPLINE_STATE_ORDER,
  stateLabel: DISCIPLINE_STATE_LABEL,
  init: ({ studentId, schoolYear, suspectedDisability }) =>
    initialDisciplineSnapshot(studentId, schoolYear, { suspectedDisability }),
  next: (snapshot, event, deps: MachineDeps) =>
    nextDisciplineState(snapshot, event, deps.registry),
  replay: (initial, events, deps: MachineDeps) =>
    replayDisciplineEvents(initial, events, deps.registry),
  getState: (snap) => snap.state,
};

/** Compute the current discipline snapshot for a (student, school-year)
 *  pair by folding the persisted incident rows through the machine.
 *  Sorts by incidentDate ascending so the replay is deterministic.
 *  Pages call this once per render; the machine itself is pure. */
export function currentDisciplineSnapshot(
  studentId: string,
  schoolYear: string,
  incidents: ReadonlyArray<DisciplineIncidentRow>,
  registry: DistrictCalendarRegistry,
): DisciplineSnapshot {
  const sorted = incidents.slice().sort((a, b) => {
    const av =
      typeof a.incidentDate === "string"
        ? a.incidentDate
        : a.incidentDate.toISOString();
    const bv =
      typeof b.incidentDate === "string"
        ? b.incidentDate
        : b.incidentDate.toISOString();
    return av < bv ? -1 : av > bv ? 1 : 0;
  });
  let snap = initialDisciplineSnapshot(studentId, schoolYear);
  for (const row of sorted) {
    const at =
      typeof row.incidentDate === "string"
        ? row.incidentDate
        : row.incidentDate.toISOString();
    const incidentEvent: DisciplineEvent = {
      type: "REMOVAL_INCIDENT",
      at,
      incident: {
        at: at.slice(0, 10),
        durationDays: row.durationSchoolDays,
        reason: row.reason,
        specialCircumstance: row.specialCircumstance ?? false,
        similarBehavior: row.similarBehaviorFlag,
        similarCircumstances: row.similarCircumstancesFlag,
      },
    };
    const r = nextDisciplineState(snap, incidentEvent, registry);
    if (r.ok) snap = r.snapshot;
    // If a row's MDR was signed, fold the outcome into the machine so
    // the rendered state reflects "manifestation determined" rather
    // than "still tracking."
    if (row.manifestationOutcome) {
      const mdrEvent: DisciplineEvent = {
        type: "MANIFESTATION_HELD",
        at,
        outcome: row.manifestationOutcome,
      };
      const r2 = nextDisciplineState(snap, mdrEvent, registry);
      if (r2.ok) snap = r2.snapshot;
    }
  }
  return snap;
}
