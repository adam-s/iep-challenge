import { ardSignAgreementSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Sign-agreement: two-step machine call.
//   1) record_attendance stamps the actor's row with the agreement
//      posture (self-loop in `reconciled` OR `adjourned_recording`).
//   2) sign_agreement advances `reconciled` → `adjourned_recording`
//      and stamps signatureAt on every participant without one.
// Both steps run inside one tx so partial state is impossible.
//
// Idempotent across state: in `adjourned_recording` step 2 is skipped
// (the state's already there + all signatureAt fields are already
// stamped). This lets each remaining required-role participant record
// their agreement after the meeting closes — necessary because the
// recordingGate needs every required role to have an `agreement` on
// file, and only the first signer's posture is captured by step 1 of
// the original reconciled-state flow.

type SignedServices = Pick<Services, "db" | "audit" | "ieps" | "rights" | "ard" | "machineDeps">;

type SignedOutput = {
  iepVersionId: string;
  meetingId: string | null;
  agreement: "agree" | "disagree" | "agree_with_exceptions";
  before: { state: string };
  after: { state: string };
  at: string;
};

export const ardSignedMutation: MutationDefinition<
  typeof ardSignAgreementSchema,
  SignedOutput,
  SignedServices
> = {
  name: "ard.signed",
  schema: ardSignAgreementSchema,
  policy: [],

  mutate: async (tx, services, input, persona) => {
    const edges = await services.rights.loadActiveEdges(tx);
    const decision = services.rights.canPerform(
      persona,
      {
        kind: "iep.transition",
        iepVersionId: input.iepVersionId,
        event: "sign_agreement",
      },
      { edges },
    );
    if (!decision.ok) throw new Error(decision.reason);

    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("iep version not found");

    const ctx = services.ard.currentContext(version.currentSnapshot);
    const existing = ctx.participants.find((p) => p.personId === persona.personId);
    if (!existing) {
      throw new Error("acting persona is not a participant on this meeting");
    }

    const at = new Date().toISOString();
    const postureResult = services.ard.machine.next(
      version.currentSnapshot,
      {
        type: "record_attendance",
        actorPersonId: persona.personId,
        participantUpdate: { ...existing, agreement: input.agreement },
      },
      services.machineDeps,
    );
    if (!postureResult.ok) {
      throw new Error(
        `could not stamp posture in current state: ${postureResult.reason}`,
      );
    }
    const postureSnapshot = postureResult.snapshot;

    const beforeAdvance = services.ard.machine.getState(postureSnapshot);
    let nextSnapshot: unknown = postureSnapshot;
    if (beforeAdvance === "reconciled") {
      const signResult = services.ard.machine.next(
        postureSnapshot,
        {
          type: "sign_agreement",
          at,
          actorPersonId: persona.personId,
        },
        services.machineDeps,
      );
      if (!signResult.ok) {
        throw new Error(`invalid transition for current state: ${signResult.reason}`);
      }
      nextSnapshot = signResult.snapshot;
    }
    // adjourned_recording: posture is recorded; state stays put.

    const beforeState = services.ard.machine.getState(version.currentSnapshot);
    const afterState = services.ard.machine.getState(nextSnapshot);

    await services.ieps.updateSnapshot(tx, input.iepVersionId, nextSnapshot);
    const current = await services.ieps.getCurrentOpenMeeting(tx, input.iepVersionId);
    if (current) {
      const finalCtx = services.ard.currentContext(nextSnapshot);
      await services.ieps.updateMeeting(tx, current.id, {
        participants: finalCtx.participants as never,
      });
    }
    return {
      iepVersionId: input.iepVersionId,
      meetingId: current?.id ?? null,
      agreement: input.agreement,
      before: { state: beforeState },
      after: { state: afterState },
      at,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => {
    // Per legacy: only emit when there's an open meeting (the audit
    // resource needs a meeting id). If there isn't one, the transition
    // completed without an audit row — that matches the legacy code path.
    if (!output.meetingId) return [];
    return [
      {
        actorPersonId: persona.personId,
        action: "ard.signed",
        resourceKind: "meeting",
        resourceId: output.meetingId,
        aggregateKind: "iep_version",
        aggregateId: output.iepVersionId,
        before: output.before,
        after: output.after,
        metadata: {
          agreement: output.agreement,
          meetingId: output.meetingId,
          at: output.at,
        },
      },
    ];
  },
};
