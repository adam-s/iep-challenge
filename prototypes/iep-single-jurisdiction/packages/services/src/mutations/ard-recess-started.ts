import { addSchoolDays, defaultCalendarRegistry } from "@iep/domain/deadlines";
import { ardRecessSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// OBL-019 — 10-school-day ARD recess on parent disagreement
// (19 TAC §89.1050(g)). Transitions in_meeting → recess_pending via
// the disagree_on_required_elements event. endsAt = +10 school days
// per the district calendar; carve-outs (activePhysicalDanger,
// expellableOffense) live in ARD context and block this transition
// via the machine guard, not here.

type RecessServices = Pick<Services, "db" | "audit" | "ieps" | "rights" | "ard" | "machineDeps">;

type RecessOutput = {
  iepVersionId: string;
  meetingId: string | null;
  before: { state: string };
  after: { state: string };
  startedAt: string;
  endsAt: string;
  dissentReason: string;
};

export const ardRecessStartedMutation: MutationDefinition<
  typeof ardRecessSchema,
  RecessOutput,
  RecessServices
> = {
  name: "ard.recess_started",
  schema: ardRecessSchema,
  policy: [],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "disagree_on_required_elements",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    const startedAt = new Date().toISOString();
    const endsAtDate = addSchoolDays(
      new Date(startedAt),
      10,
      defaultCalendarRegistry(),
    );
    const endsAt = endsAtDate.toISOString();

    const beforeState = services.ard.machine.getState(version.currentSnapshot);
    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "disagree_on_required_elements",
        startedAt,
        endsAt,
        actorPersonId: persona.personId,
      },
      services.machineDeps,
    );
    if (!result.ok) {
      throw new Error(`invalid transition for current state: ${result.reason}`);
    }
    const nextSnapshot = result.snapshot;
    const afterState = services.ard.machine.getState(nextSnapshot);

    await services.ieps.updateSnapshot(tx, input.iepVersionId, nextSnapshot);

    const current = await services.ieps.getCurrentOpenMeeting(
      tx,
      input.iepVersionId,
    );
    if (current) {
      const ctx = services.ard.currentContext(nextSnapshot);
      await services.ieps.updateMeeting(tx, current.id, {
        participants: ctx.participants as never,
      });
    }

    return {
      iepVersionId: input.iepVersionId,
      meetingId: current?.id ?? null,
      before: { state: beforeState },
      after: { state: afterState },
      startedAt,
      endsAt,
      dissentReason: input.dissentReason,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "ard.recess_started",
      resourceKind: output.meetingId ? "meeting" : "iep_version",
      resourceId: output.meetingId ?? output.iepVersionId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: output.before,
      after: output.after,
      metadata: {
        startedAt: output.startedAt,
        endsAt: output.endsAt,
        dissentReason: output.dissentReason,
        meetingId: output.meetingId ?? undefined,
      },
    },
  ],
};
