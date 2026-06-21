import { ardReconveneSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// OBL-019 follow-on — reconvene the ARD after a 10-school-day recess.
// recess_pending → in_meeting via the reconvene event.

type ReconveneServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "ard" | "machineDeps"
>;

type ReconveneOutput = {
  iepVersionId: string;
  meetingId: string | null;
  before: { state: string };
  after: { state: string };
  at: string;
};

export const ardReconvenedMutation: MutationDefinition<
  typeof ardReconveneSchema,
  ReconveneOutput,
  ReconveneServices
> = {
  name: "ard.reconvened",
  schema: ardReconveneSchema,
  policy: [],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "reconvene",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    const at = new Date().toISOString();
    const beforeState = services.ard.machine.getState(version.currentSnapshot);
    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "reconvene",
        at,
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
      at,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "ard.reconvened",
      resourceKind: output.meetingId ? "meeting" : "iep_version",
      resourceId: output.meetingId ?? output.iepVersionId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: output.before,
      after: output.after,
      metadata: { at: output.at, meetingId: output.meetingId ?? undefined },
    },
  ],
};
