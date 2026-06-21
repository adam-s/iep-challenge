import { ardRecordAttendanceSchema } from "@iep/domain/forms";
import type { ARDParticipant } from "@iep/domain/machines";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type Need = Pick<Services, "db" | "audit" | "ieps" | "rights" | "ard" | "machineDeps">;
type Out = {
  iepVersionId: string;
  meetingId: string | null;
  participant: ARDParticipant;
};

export const ardAttendanceRecordedMutation: MutationDefinition<
  typeof ardRecordAttendanceSchema,
  Out,
  Need
> = {
  name: "ard.attendance_recorded",
  schema: ardRecordAttendanceSchema,
  policy: [],
  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "record_attendance",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    // Merge with existing participant so signatureAt + agreement aren't
    // wiped by upsertParticipant's by-personId replace.
    const ctx = services.ard.currentContext(version.currentSnapshot);
    const existing = ctx.participants.find((p) => p.personId === input.personId);
    const at = new Date().toISOString();
    const merged: ARDParticipant = {
      ...(existing ?? {}),
      personId: input.personId,
      requiredRole: input.requiredRole,
      attendedAt: input.attended ? at : undefined,
    };

    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "record_attendance",
        actorPersonId: persona.personId,
        participantUpdate: merged,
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
      const nextCtx = services.ard.currentContext(nextSnapshot);
      await services.ieps.updateMeeting(tx, current.id, {
        participants: nextCtx.participants as never,
      });
    }
    return {
      iepVersionId: input.iepVersionId,
      meetingId: current?.id ?? null,
      participant: merged,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => {
    if (!output.meetingId) return [];
    return [
      {
        actorPersonId: persona.personId,
        action: "ard.attendance_recorded",
        resourceKind: "meeting",
        resourceId: output.meetingId,
        aggregateKind: "iep_version",
        aggregateId: output.iepVersionId,
        metadata: { participant: output.participant, meetingId: output.meetingId },
      },
    ];
  },
};
