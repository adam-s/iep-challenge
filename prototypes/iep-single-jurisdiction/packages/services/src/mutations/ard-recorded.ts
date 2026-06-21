import { ardRecordMeetingSchema, type ArdSpecialFactors } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type Need = Pick<Services, "db" | "audit" | "ieps" | "rights" | "ard" | "machineDeps">;
type Out = {
  iepVersionId: string;
  meetingId: string | null;
  specialFactors: ArdSpecialFactors;
  recordedAt: string;
};

export const ardRecordedMutation: MutationDefinition<
  typeof ardRecordMeetingSchema,
  Out,
  Need
> = {
  name: "ard.recorded",
  schema: ardRecordMeetingSchema,
  policy: [],
  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "record_meeting",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    const recordedAt = new Date().toISOString();
    const { iepVersionId: _drop, ...specialFactors } = input;
    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "record_meeting",
        actorPersonId: persona.personId,
        recordedAt,
        specialFactors,
      },
      services.machineDeps,
    );
    if (!result.ok) {
      throw new Error(`invalid transition for current state: ${result.reason}`);
    }
    const nextSnapshot = result.snapshot;

    await services.ieps.updateSnapshot(tx, input.iepVersionId, nextSnapshot);
    const current = await services.ieps.getCurrentOpenMeeting(tx, input.iepVersionId);
    if (current) {
      await services.ieps.updateMeeting(tx, current.id, {
        recordedAt: new Date(recordedAt),
        specialFactorsConsidered: specialFactors as never,
      });
    }
    return {
      iepVersionId: input.iepVersionId,
      meetingId: current?.id ?? null,
      specialFactors,
      recordedAt,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => {
    if (!output.meetingId) return [];
    return [
      {
        actorPersonId: persona.personId,
        action: "ard.recorded",
        resourceKind: "meeting",
        resourceId: output.meetingId,
        aggregateKind: "iep_version",
        aggregateId: output.iepVersionId,
        metadata: {
          specialFactors: output.specialFactors,
          meetingId: output.meetingId,
          recordedAt: output.recordedAt,
        },
      },
    ];
  },
};
