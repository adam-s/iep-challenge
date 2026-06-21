import { ardConveneSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type Need = Pick<Services, "db" | "audit" | "ieps" | "rights" | "ard" | "machineDeps">;
type Out = {
  iepVersionId: string;
  meetingId: string;
  before: { state: string };
  after: { state: string };
  conveneAt: string;
};

export const ardConvenedMutation: MutationDefinition<
  typeof ardConveneSchema,
  Out,
  Need
> = {
  name: "ard.convened",
  schema: ardConveneSchema,
  policy: [],
  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "convene_meeting",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    const conveneAt = new Date().toISOString();
    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "convene_meeting",
        conveneAt,
        actorPersonId: persona.personId,
      },
      services.machineDeps,
    );
    if (!result.ok) {
      throw new Error(`invalid transition for current state: ${result.reason}`);
    }
    const nextSnapshot = result.snapshot;
    const before = { state: services.ard.machine.getState(version.currentSnapshot) };
    const after = { state: services.ard.machine.getState(nextSnapshot) };

    await services.ieps.updateSnapshot(tx, input.iepVersionId, nextSnapshot);
    const current = await services.ieps.getCurrentOpenMeeting(tx, input.iepVersionId);
    if (!current) {
      throw new Error("convene_meeting fired but no open meeting row exists");
    }
    await services.ieps.updateMeeting(tx, current.id, {
      scheduledAt: new Date(conveneAt),
    });
    return {
      iepVersionId: input.iepVersionId,
      meetingId: current.id,
      before,
      after,
      conveneAt,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "ard.convened",
      resourceKind: "meeting",
      resourceId: output.meetingId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      before: output.before,
      after: output.after,
      metadata: { conveneAt: output.conveneAt, meetingId: output.meetingId },
    },
  ],
};
