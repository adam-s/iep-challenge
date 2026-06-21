/**
 * Discipline state machine (ADR-0005, 34 CFR §300.530–§300.536).
 *
 * Tracks per-student removal-day accumulation, manifestation-determination
 * triggers, IAES (interim alternative educational setting) placements, and
 * stay-put rules. The machine is the source of truth for what kind of
 * placement the student is in; the cumulative-day counter lives in context.
 *
 * High-level states:
 *   regular_placement
 *     ↓  short_term_removal (≤10 cumulative school days)
 *   tracking_with_services  (services continue per §300.530(d))
 *     ↓  exceed 10 cumulative days  → manifestation_determination
 *   manifestation_determination
 *     ↓ yes  → return_to_placement + FBA/BIP review + services
 *     ↓ no   → continued_removal_with_services
 *   IAES special-circumstance branch (weapon / drugs / serious_bodily_injury):
 *     regular_placement → iaes_placement (up to 45 school days §300.530(g))
 *     iaes_placement → stay_put_in_iaes (if parent appeals; §300.533)
 *   Restraint is a parallel sub-event: emits a restraint_recorded event
 *   without changing primary placement state.
 */

import { assign, createActor, setup } from "xstate";

export type DisciplinePlacementState =
  | "regular_placement"
  | "tracking_with_services"
  | "manifestation_determination"
  | "continued_removal_with_services"
  | "return_to_placement"
  | "iaes_placement"
  | "stay_put_in_iaes"
  | "resolved";

export type SpecialCircumstance = "weapon" | "drugs" | "serious_bodily_injury";

export interface DisciplineIncident {
  incidentId: string;
  date: string;
  durationDays: number;
  reason: string;
  similarBehaviorFlag?: boolean;
  similarCircumstancesFlag?: boolean;
}

export interface DisciplineContext {
  studentId: string;
  schoolYear: string;
  cumulativeRemovalDays: number;
  incidents: DisciplineIncident[];
  manifestationDecision?: "yes_manifestation" | "no_manifestation";
  manifestationDeterminedAt?: string;
  iaesStartedAt?: string;
  iaesEndsAt?: string;
  iaesSpecialCircumstance?: SpecialCircumstance;
  appealFiledAt?: string;
  // 19 TAC §89.1053(e)(2)-(3): TWO distinct parent notifications are required.
  //  - verbal: good-faith effort on the day of restraint
  //  - written: placed in mail or otherwise provided within ONE school day
  // The audit-log payload separately must include the 11 items at §89.1053(e)(5).
  restraintEvents: Array<{
    at: string;
    details: string;
    /** §89.1053(e)(2) — verbal good-faith effort same day. */
    parentNotifiedVerballyAt?: string;
    /** §89.1053(e)(3) — written notice within one school day. */
    parentNotifiedInWritingAt?: string;
    /** §89.1053(e)(5) — 11 documentation items. */
    documentation?: {
      studentName?: string;
      administratorName?: string;
      startedAt?: string;
      endedAt?: string;
      location?: string;
      restraintNature?: string;
      precedingActivity?: string;
      promptingBehavior?: string;
      deEscalationEfforts?: string;
      postRestraintObservation?: string;
      bipFollowupStatus?: string;
    };
  }>;
}

export type DisciplineEvent =
  | {
      type: "record_short_removal";
      incident: DisciplineIncident;
      actorPersonId: string;
    }
  | {
      type: "record_special_circumstance_removal";
      incident: DisciplineIncident;
      specialCircumstance: SpecialCircumstance;
      startedAt: string;
      endsAt: string;
      actorPersonId: string;
    }
  | {
      type: "trigger_manifestation_review";
      actorPersonId: string;
      reason: string;
    }
  | {
      type: "record_manifestation_decision";
      decision: "yes_manifestation" | "no_manifestation";
      decidedAt: string;
      actorPersonId: string;
    }
  | { type: "return_to_placement"; actorPersonId: string; at: string }
  | { type: "appeal_filed"; actorPersonId: string; at: string }
  | { type: "iaes_concluded"; actorPersonId: string; at: string }
  | {
      type: "record_restraint";
      at: string;
      details: string;
      /** §89.1053(e)(2) — verbal good-faith effort same day. */
      parentNotifiedVerballyAt?: string;
      /** §89.1053(e)(3) — written notice within one school day. */
      parentNotifiedInWritingAt?: string;
      documentation?: NonNullable<
        DisciplineContext["restraintEvents"][number]["documentation"]
      >;
      actorPersonId: string;
    }
  | { type: "resolve"; actorPersonId: string };

const CUMULATIVE_THRESHOLD = 10;

export const disciplineMachine = setup({
  types: {
    context: {} as DisciplineContext,
    events: {} as DisciplineEvent,
    input: {} as Partial<DisciplineContext> & {
      studentId: string;
      schoolYear: string;
    },
  },
  guards: {
    exceedsCumulativeThreshold: ({ context, event }) => {
      if (event.type !== "record_short_removal") return false;
      return (
        context.cumulativeRemovalDays + event.incident.durationDays >
        CUMULATIVE_THRESHOLD
      );
    },
    underCumulativeThreshold: ({ context, event }) => {
      if (event.type !== "record_short_removal") return false;
      return (
        context.cumulativeRemovalDays + event.incident.durationDays <=
        CUMULATIVE_THRESHOLD
      );
    },
    isManifestation: ({ event }) =>
      event.type === "record_manifestation_decision" &&
      event.decision === "yes_manifestation",
    isNotManifestation: ({ event }) =>
      event.type === "record_manifestation_decision" &&
      event.decision === "no_manifestation",
  },
}).createMachine({
  id: "discipline",
  initial: "regular_placement",
  context: ({ input }) => ({
    studentId: input.studentId,
    schoolYear: input.schoolYear,
    cumulativeRemovalDays: input.cumulativeRemovalDays ?? 0,
    incidents: input.incidents ?? [],
    manifestationDecision: input.manifestationDecision,
    manifestationDeterminedAt: input.manifestationDeterminedAt,
    iaesStartedAt: input.iaesStartedAt,
    iaesEndsAt: input.iaesEndsAt,
    iaesSpecialCircumstance: input.iaesSpecialCircumstance,
    appealFiledAt: input.appealFiledAt,
    restraintEvents: input.restraintEvents ?? [],
  }),
  on: {
    record_restraint: {
      actions: assign({
        restraintEvents: ({ context, event }) => {
          if (event.type !== "record_restraint") return context.restraintEvents;
          return [
            ...context.restraintEvents,
            {
              at: event.at,
              details: event.details,
              parentNotifiedVerballyAt: event.parentNotifiedVerballyAt,
              parentNotifiedInWritingAt: event.parentNotifiedInWritingAt,
              documentation: event.documentation,
            },
          ];
        },
      }),
    },
    record_special_circumstance_removal: {
      target: ".iaes_placement",
      actions: assign({
        incidents: ({ context, event }) => [...context.incidents, event.incident],
        iaesStartedAt: ({ event }) => event.startedAt,
        iaesEndsAt: ({ event }) => event.endsAt,
        iaesSpecialCircumstance: ({ event }) => event.specialCircumstance,
      }),
    },
  },
  states: {
    regular_placement: {
      on: {
        record_short_removal: [
          {
            guard: "exceedsCumulativeThreshold",
            target: "manifestation_determination",
            actions: assign({
              incidents: ({ context, event }) => [...context.incidents, event.incident],
              cumulativeRemovalDays: ({ context, event }) =>
                context.cumulativeRemovalDays + event.incident.durationDays,
            }),
          },
          {
            guard: "underCumulativeThreshold",
            target: "tracking_with_services",
            actions: assign({
              incidents: ({ context, event }) => [...context.incidents, event.incident],
              cumulativeRemovalDays: ({ context, event }) =>
                context.cumulativeRemovalDays + event.incident.durationDays,
            }),
          },
        ],
      },
    },
    tracking_with_services: {
      on: {
        record_short_removal: [
          {
            guard: "exceedsCumulativeThreshold",
            target: "manifestation_determination",
            actions: assign({
              incidents: ({ context, event }) => [...context.incidents, event.incident],
              cumulativeRemovalDays: ({ context, event }) =>
                context.cumulativeRemovalDays + event.incident.durationDays,
            }),
          },
          {
            guard: "underCumulativeThreshold",
            actions: assign({
              incidents: ({ context, event }) => [...context.incidents, event.incident],
              cumulativeRemovalDays: ({ context, event }) =>
                context.cumulativeRemovalDays + event.incident.durationDays,
            }),
          },
        ],
        trigger_manifestation_review: { target: "manifestation_determination" },
        return_to_placement: { target: "regular_placement" },
      },
    },
    manifestation_determination: {
      on: {
        record_manifestation_decision: [
          {
            guard: "isManifestation",
            target: "return_to_placement",
            actions: assign({
              manifestationDecision: ({ event }) =>
                event.type === "record_manifestation_decision" ? event.decision : undefined,
              manifestationDeterminedAt: ({ event }) =>
                event.type === "record_manifestation_decision" ? event.decidedAt : undefined,
            }),
          },
          {
            guard: "isNotManifestation",
            target: "continued_removal_with_services",
            actions: assign({
              manifestationDecision: ({ event }) =>
                event.type === "record_manifestation_decision" ? event.decision : undefined,
              manifestationDeterminedAt: ({ event }) =>
                event.type === "record_manifestation_decision" ? event.decidedAt : undefined,
            }),
          },
        ],
      },
    },
    return_to_placement: {
      on: {
        resolve: { target: "resolved" },
        record_short_removal: [
          {
            guard: "exceedsCumulativeThreshold",
            target: "manifestation_determination",
            actions: assign({
              incidents: ({ context, event }) => [...context.incidents, event.incident],
              cumulativeRemovalDays: ({ context, event }) =>
                context.cumulativeRemovalDays + event.incident.durationDays,
            }),
          },
          {
            target: "tracking_with_services",
            actions: assign({
              incidents: ({ context, event }) => [...context.incidents, event.incident],
              cumulativeRemovalDays: ({ context, event }) =>
                context.cumulativeRemovalDays + event.incident.durationDays,
            }),
          },
        ],
      },
    },
    continued_removal_with_services: {
      on: {
        return_to_placement: { target: "regular_placement" },
        resolve: { target: "resolved" },
      },
    },
    iaes_placement: {
      on: {
        appeal_filed: {
          target: "stay_put_in_iaes",
          actions: assign({ appealFiledAt: ({ event }) => event.at }),
        },
        iaes_concluded: { target: "regular_placement" },
      },
    },
    stay_put_in_iaes: {
      on: {
        iaes_concluded: { target: "regular_placement" },
      },
    },
    resolved: { type: "final" },
  },
});

/* ============================================================================
 * Replay
 * ========================================================================== */

export interface AuditReplayEvent {
  action: string;
  actorPersonId: string;
  at: string;
  metadata?: Record<string, unknown>;
}

export interface ReplayResult {
  state: DisciplinePlacementState;
  context: DisciplineContext;
  ignored: AuditReplayEvent[];
}

function buildMachineEvent(e: AuditReplayEvent): DisciplineEvent | null {
  switch (e.action) {
    case "discipline.short_removal_recorded":
      return {
        type: "record_short_removal",
        actorPersonId: e.actorPersonId,
        incident: e.metadata?.incident as DisciplineIncident,
      };
    case "discipline.special_circumstance_removal":
      return {
        type: "record_special_circumstance_removal",
        actorPersonId: e.actorPersonId,
        incident: e.metadata?.incident as DisciplineIncident,
        specialCircumstance: e.metadata?.specialCircumstance as SpecialCircumstance,
        startedAt: e.at,
        endsAt: (e.metadata?.endsAt as string) ?? e.at,
      };
    case "discipline.manifestation_review_triggered":
      return {
        type: "trigger_manifestation_review",
        actorPersonId: e.actorPersonId,
        reason: (e.metadata?.reason as string) ?? "",
      };
    case "discipline.manifestation_decision_recorded":
      return {
        type: "record_manifestation_decision",
        actorPersonId: e.actorPersonId,
        decision: e.metadata?.decision as "yes_manifestation" | "no_manifestation",
        decidedAt: e.at,
      };
    case "discipline.returned_to_placement":
      return { type: "return_to_placement", actorPersonId: e.actorPersonId, at: e.at };
    case "discipline.appeal_filed":
      return { type: "appeal_filed", actorPersonId: e.actorPersonId, at: e.at };
    case "discipline.iaes_concluded":
      return { type: "iaes_concluded", actorPersonId: e.actorPersonId, at: e.at };
    case "discipline.restraint_recorded":
      return {
        type: "record_restraint",
        actorPersonId: e.actorPersonId,
        at: e.at,
        details: (e.metadata?.details as string) ?? "",
        parentNotifiedVerballyAt: e.metadata?.parentNotifiedVerballyAt as string | undefined,
        parentNotifiedInWritingAt: e.metadata?.parentNotifiedInWritingAt as string | undefined,
      };
    case "discipline.resolved":
      return { type: "resolve", actorPersonId: e.actorPersonId };
    default:
      return null;
  }
}

export function replayDiscipline(args: {
  studentId: string;
  schoolYear: string;
  events: AuditReplayEvent[];
}): ReplayResult {
  const actor = createActor(disciplineMachine, {
    input: { studentId: args.studentId, schoolYear: args.schoolYear },
  });
  actor.start();
  const ignored: AuditReplayEvent[] = [];

  for (const e of args.events) {
    const machineEvent = buildMachineEvent(e);
    if (!machineEvent) {
      ignored.push(e);
      continue;
    }
    const before = actor.getSnapshot();
    actor.send(machineEvent);
    const after = actor.getSnapshot();
    const incidentsChanged = before.context.incidents.length !== after.context.incidents.length;
    const restraintsChanged = before.context.restraintEvents.length !== after.context.restraintEvents.length;
    if (before.value === after.value && !incidentsChanged && !restraintsChanged) {
      ignored.push(e);
    }
  }

  const snapshot = actor.getSnapshot();
  return {
    state: snapshot.value as DisciplinePlacementState,
    context: snapshot.context,
    ignored,
  };
}
