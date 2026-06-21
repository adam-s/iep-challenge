// Manifestation determination review — §300.530(e).
//
// When a removal constitutes a change of placement (suspension > 10
// consecutive school days, or a pattern), the team must meet WITHIN
// 10 SCHOOL DAYS to decide both:
//   (i)  was the conduct caused by, or had a direct and substantial
//        relationship to, the child's disability? — relatednessIsManifestation
//   (ii) was the conduct the direct result of the LEA's failure to
//        implement the IEP? — implementationFailureCausedIt
//
// If YES to either → manifestation. (FBA/BIP per §300.530(f);
//   return to placement unless parent agrees to change.)
// If NO to both    → not a manifestation. School discipline as for
//   nondisabled peers; FAPE during removal continues.
//
// States:
//   triggered (initial)            — disciplinary event recorded
//     schedule_meeting → scheduled
//     withdraw         → withdrawn
//
//   scheduled
//     convene → in_review
//     withdraw → withdrawn
//
//   in_review
//     determine_is_manifestation     → is_manifestation     (final)
//     determine_not_manifestation    → not_manifestation    (final)
//     withdraw                       → withdrawn            (final)

import { assign, setup } from "xstate";

export type DisciplineKind =
  | "suspension_over_10_days"
  | "pattern_of_removals"
  | "weapon_drugs_serious_injury"
  | "other";

export interface ManifestationContext {
  readonly disciplineKind: DisciplineKind;
  readonly incidentDate: string | undefined;
  readonly summary: string;
  readonly triggeredAt: string | undefined;
  readonly scheduledFor: string | undefined;
  readonly convenedAt: string | undefined;
  readonly determinedAt: string | undefined;
  readonly relatednessIsManifestation: boolean | undefined;
  readonly implementationFailureCausedIt: boolean | undefined;
  readonly relatednessBasis: string | undefined;
  readonly implementationBasis: string | undefined;
  readonly withdrawnAt: string | undefined;
}

export type ManifestationEvent =
  | { type: "schedule_meeting"; at: string; scheduledFor: string }
  | { type: "convene"; at: string }
  | {
      type: "determine_is_manifestation";
      at: string;
      relatednessIsManifestation: boolean;
      implementationFailureCausedIt: boolean;
      relatednessBasis: string;
      implementationBasis: string;
    }
  | {
      type: "determine_not_manifestation";
      at: string;
      relatednessBasis: string;
      implementationBasis: string;
    }
  | { type: "withdraw"; at: string };

const scope = setup({
  types: {
    context: {} as ManifestationContext,
    events: {} as ManifestationEvent,
    input: {} as Partial<ManifestationContext>,
  },
  guards: {
    // Sanity guard: a "manifestation" verdict requires at least one of
    // the two §300.530(e)(1) prongs to be YES.
    atLeastOneProngYes: ({ event }) =>
      event.type === "determine_is_manifestation" &&
      (event.relatednessIsManifestation === true ||
        event.implementationFailureCausedIt === true),
  },
  actions: {
    stampScheduled: assign({
      scheduledFor: ({ event }) =>
        event.type === "schedule_meeting" ? event.scheduledFor : undefined,
    }),
    stampConvened: assign({
      convenedAt: ({ event }) =>
        event.type === "convene" ? event.at : undefined,
    }),
    stampIsManifestation: assign({
      determinedAt: ({ event }) =>
        event.type === "determine_is_manifestation" ? event.at : undefined,
      relatednessIsManifestation: ({ event }) =>
        event.type === "determine_is_manifestation"
          ? event.relatednessIsManifestation
          : undefined,
      implementationFailureCausedIt: ({ event }) =>
        event.type === "determine_is_manifestation"
          ? event.implementationFailureCausedIt
          : undefined,
      relatednessBasis: ({ event }) =>
        event.type === "determine_is_manifestation"
          ? event.relatednessBasis
          : undefined,
      implementationBasis: ({ event }) =>
        event.type === "determine_is_manifestation"
          ? event.implementationBasis
          : undefined,
    }),
    stampNotManifestation: assign({
      determinedAt: ({ event }) =>
        event.type === "determine_not_manifestation" ? event.at : undefined,
      relatednessIsManifestation: ({ event }) =>
        event.type === "determine_not_manifestation" ? false : undefined,
      implementationFailureCausedIt: ({ event }) =>
        event.type === "determine_not_manifestation" ? false : undefined,
      relatednessBasis: ({ event }) =>
        event.type === "determine_not_manifestation"
          ? event.relatednessBasis
          : undefined,
      implementationBasis: ({ event }) =>
        event.type === "determine_not_manifestation"
          ? event.implementationBasis
          : undefined,
    }),
    stampWithdrawn: assign({
      withdrawnAt: ({ event }) =>
        event.type === "withdraw" ? event.at : undefined,
    }),
  },
});

/** Qualified runtime machine id — single source of truth for the literal. */
export const MANIFESTATION_MACHINE_ID = "manifestation.manifestationFlow";

export const manifestationFlowMachine = scope.createMachine({
  id: "manifestationFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<ManifestationContext>;
    return {
      disciplineKind: i.disciplineKind ?? "other",
      incidentDate: i.incidentDate,
      summary: i.summary ?? "",
      triggeredAt: i.triggeredAt,
      scheduledFor: i.scheduledFor,
      convenedAt: i.convenedAt,
      determinedAt: i.determinedAt,
      relatednessIsManifestation: i.relatednessIsManifestation,
      implementationFailureCausedIt: i.implementationFailureCausedIt,
      relatednessBasis: i.relatednessBasis,
      implementationBasis: i.implementationBasis,
      withdrawnAt: i.withdrawnAt,
    };
  },
  initial: "triggered",
  states: {
    triggered: {
      on: {
        schedule_meeting: { target: "scheduled", actions: "stampScheduled" },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    scheduled: {
      on: {
        convene: { target: "in_review", actions: "stampConvened" },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    in_review: {
      on: {
        determine_is_manifestation: {
          target: "is_manifestation",
          guard: "atLeastOneProngYes",
          actions: "stampIsManifestation",
        },
        determine_not_manifestation: {
          target: "not_manifestation",
          actions: "stampNotManifestation",
        },
        withdraw: { target: "withdrawn", actions: "stampWithdrawn" },
      },
    },
    is_manifestation: { type: "final" },
    not_manifestation: { type: "final" },
    withdrawn: { type: "final" },
  },
});

export { currentStateOf } from "@plugin/runtime";

export const DISCIPLINE_KINDS: readonly DisciplineKind[] = [
  "suspension_over_10_days",
  "pattern_of_removals",
  "weapon_drugs_serious_injury",
  "other",
];
