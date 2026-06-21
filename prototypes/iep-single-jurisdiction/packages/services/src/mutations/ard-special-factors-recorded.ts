import { ardSpecialFactorsRecordedSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// OBL-045 / §300.324(a)(2) — record the team's consideration of the
// six special factors. Writes the booleans to meetings.special_factors_considered
// AND patches the ARD snapshot context so the recordingGate can see
// fresh values when finalize fires. Two writes, one transaction.

type SpecialFactorsServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "ard"
>;

type SpecialFactorsOutput = {
  iepVersionId: string;
  meetingId: string;
  factors: Record<string, boolean>;
};

export const ardSpecialFactorsRecordedMutation: MutationDefinition<
  typeof ardSpecialFactorsRecordedSchema,
  SpecialFactorsOutput,
  SpecialFactorsServices
> = {
  name: "ard.special_factors_recorded",
  schema: ardSpecialFactorsRecordedSchema,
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

    const current = await services.ieps.getCurrentOpenMeeting(
      tx,
      input.iepVersionId,
    );
    if (!current) {
      throw new Error("no open meeting for this version — convene first");
    }

    await services.ieps.updateMeeting(tx, current.id, {
      specialFactorsConsidered: input.factors as never,
    });

    // Keep the ARD context in sync so the recordingGate sees fresh
    // values at finalize. Patch the snapshot directly — no state
    // change, just a context refresh.
    const snapshot = version.currentSnapshot;
    const ctx = services.ard.currentContext(snapshot);
    const patched = {
      ...(snapshot as Record<string, unknown>),
      context: {
        ...ctx,
        specialFactorsConsidered: input.factors,
      },
    };
    await services.ieps.updateSnapshot(tx, input.iepVersionId, patched);

    return {
      iepVersionId: input.iepVersionId,
      meetingId: current.id,
      factors: input.factors,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "ard.special_factors_recorded",
      resourceKind: "meeting",
      resourceId: output.meetingId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      after: { specialFactorsConsidered: output.factors },
      metadata: { factors: output.factors },
    },
  ],
};
