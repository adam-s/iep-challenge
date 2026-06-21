import { ardFinalizeSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Finalize: defense-in-depth validateForFinalization (recordingGate +
// OBL-011 goal validator), compile_deliberations transition, snapshot
// + meeting writes, and OBL-008 notice fan-out — all in one tx.

type FinalizeServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights" | "ard" | "notify" | "notices" | "machineDeps"
>;

type FinalizeOutput = {
  iepVersionId: string;
  meetingId: string | null;
  before: { state: string };
  after: { state: string };
  at: string;
};

export const ardFinalizedMutation: MutationDefinition<
  typeof ardFinalizeSchema,
  FinalizeOutput,
  FinalizeServices
> = {
  name: "ard.finalized",
  schema: ardFinalizeSchema,
  policy: [],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "compile_deliberations",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    const goals = await services.ieps.listGoals(tx, input.iepVersionId);
    const check = services.ard.validateForFinalization(
      version.currentSnapshot,
      goals as never,
    );
    if (!check.ok) throw new Error(check.reasons.join(" • "));

    const at = new Date().toISOString();
    const result = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "compile_deliberations",
        at,
        actorPersonId: persona.personId,
      },
      services.machineDeps,
    );
    if (!result.ok) {
      throw new Error(`invalid transition for current state: ${result.reason}`);
    }
    const nextSnapshot = result.snapshot;

    await services.ieps.updateSnapshot(tx, input.iepVersionId, nextSnapshot, {
      approvalState: "approved",
      effectiveAt: new Date(at),
    });
    const current = await services.ieps.getCurrentOpenMeeting(tx, input.iepVersionId);
    if (current) {
      await services.ieps.updateMeeting(tx, current.id, {
        finalizedAt: new Date(at),
      });
    }

    // OBL-008 fan-out: notice per resolved recipient.
    const recipients = await services.notify.resolveRecipients(tx, input.iepVersionId);
    const effectiveAt = new Date(at);
    for (const r of recipients) {
      await services.notices.create(tx, {
        iepVersionId: input.iepVersionId,
        recipientPersonId: r.personId,
        responsibilityRef: r.reasons[0] ?? "RESPONSIBLE_FOR (unspecified)",
        channel: "in_app",
        status: "pending",
        effectiveAt,
      });
    }

    return {
      iepVersionId: input.iepVersionId,
      meetingId: current?.id ?? null,
      before: { state: services.ard.machine.getState(version.currentSnapshot) },
      after: { state: services.ard.machine.getState(nextSnapshot) },
      at,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "ard.finalized",
      resourceKind: "iep_version",
      resourceId: output.iepVersionId,
      before: output.before,
      after: output.after,
      metadata: {
        at: output.at,
        meetingId: output.meetingId ?? undefined,
        approvalState: "approved",
      },
    },
  ],
};
