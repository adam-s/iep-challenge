// ARD lifecycle server actions. Every action goes through advanceArd
// which is the load-bearing seam between the framework's
// stateMachines primitive and @plugin/workflow:
//
//   1. workflows.getWorkflow(workflowId) → row with state + timestamps
//      + requiredRoles + participants
//   2. seedInput = row's context-shaped fields
//   3. ctx.stateMachines.createOrRestore("iep-meeting.ardLifecycle",
//      workflowId, snapshots, seedInput, { initialMachineState: row.state })
//   4. ctx.stateMachines.sendAndPersist(actor, event, workflowId, snapshots)
//   5. read context timestamps from the new snapshot, mirror back to
//      the workflow row via workflows.updateWorkflow(...).
//
// The workflow row is the queryable projection; the snapshot is the
// orchestration source of truth; both agree by construction at every
// advance.

import { defineServerAction } from "@plugin/core";
import type { ResolvedDeps, ServerActionContext } from "@plugin/core";
import { createSnapshotStoreBinding } from "@plugin/runtime";
import {
  defineFlow,
  REQUIRED_ROLES,
  requireWorkflowId,
  validateParticipant,
  workflowApiRef,
  workflowTarget,
  type ParticipantRecord,
  type RequiredRole,
  type Workflow,
  type WorkflowApi,
} from "@plugin/workflow";

import { ARD_MACHINE_ID, type ARDContext, type ARDEvent } from "./ardFlow.js";

const storeBinding = createSnapshotStoreBinding("iep-meeting");
export const bindArdStore = storeBinding.bind;

const ARD_DEPS = { workflows: workflowApiRef } as const;
type ArdCtx = ServerActionContext<ResolvedDeps<typeof ARD_DEPS>>;

export interface AdvanceArdResult {
  readonly workflowId: string;
  readonly fromState: string;
  readonly toState: string;
}

const flow = defineFlow<ARDContext, ARDEvent>(
  {
    machineId: ARD_MACHINE_ID,
    // Same state graph drives three workflow type labels: the standard
    // ARD lifecycle, the explicit annual-review variant, and transfer-in
    // workflows that can `adopt_as_transferred` straight to active (or
    // run the meeting flow if the team prefers to convene).
    workflowType: ["ard", "annual_review", "transfer_in"] as const,
    initialState: "proposed",
    hydrate: (row: Workflow) => ({
      requiredRoles: row.requiredRoles as readonly RequiredRole[],
      participants: row.participants as readonly ParticipantRecord[],
      ...(row.scheduledAt !== undefined ? { scheduledAt: row.scheduledAt } : {}),
      ...(row.heldAt !== undefined ? { heldAt: row.heldAt } : {}),
      ...(row.noticeSentAt !== undefined
        ? { noticeSentAt: row.noticeSentAt }
        : {}),
      ...(row.recessStartedAt !== undefined
        ? { recessStartedAt: row.recessStartedAt }
        : {}),
      ...(row.recessEndsAt !== undefined
        ? { recessEndsAt: row.recessEndsAt }
        : {}),
      ...(row.finalizedAt !== undefined
        ? { finalizedAt: row.finalizedAt }
        : {}),
    }),
    mirror: (snap) => ({
      columns: {
        participants: snap.participants as readonly ParticipantRecord[],
        ...(snap.noticeSentAt !== undefined
          ? { noticeSentAt: snap.noticeSentAt }
          : {}),
        ...(snap.heldAt !== undefined ? { heldAt: snap.heldAt } : {}),
        ...(snap.recessStartedAt !== undefined
          ? { recessStartedAt: snap.recessStartedAt }
          : {}),
        ...(snap.recessEndsAt !== undefined
          ? { recessEndsAt: snap.recessEndsAt }
          : {}),
        ...(snap.finalizedAt !== undefined
          ? { finalizedAt: snap.finalizedAt }
          : {}),
      },
    }),
  },
  storeBinding,
);

// ARD-specific advance wrapper. record_attendance is an INTERNAL
// transition (no target), so fromState === toState is the expected
// outcome — every other event MUST change state. The throw catches
// double-fired events (e.g., user double-clicks "Send Notice").
async function advance(
  workflowId: string,
  event: ARDEvent,
  ctx: ArdCtx,
): Promise<AdvanceArdResult> {
  const r = await flow.advance(workflowId, event, ctx);
  if (event.type !== "record_attendance" && r.fromState === r.toState) {
    throw new Error(
      `iep-meeting: event "${event.type}" did not apply in state "${r.fromState}" — either it is not valid for this state, or a required precondition/guard (e.g. quorum) was not met`,
    );
  }
  return { workflowId, fromState: r.fromState, toState: r.toState };
}

// ── Input shape ────────────────────────────────────────────────────
interface WorkflowIdInput {
  readonly workflowId: string;
}

// ── Actions ────────────────────────────────────────────────────────

export const sendNoticeAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "sendNotice",
  policy: "iep-meeting.sendNotice",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.sendNotice",
    );
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "iep-meeting.sendNotice") };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      { type: "send_notice", at: new Date().toISOString() },
      ctx,
    );
  },
});

export const waiveNoticeWindowAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "waiveNoticeWindow",
  policy: "iep-meeting.waiveNoticeWindow",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.waiveNoticeWindow",
    );
  },
  validateInput(raw) {
    return {
      workflowId: requireWorkflowId(raw, "iep-meeting.waiveNoticeWindow"),
    };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      { type: "waive_5_day_notice", at: new Date().toISOString() },
      ctx,
    );
  },
});

export const conveneMeetingAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "conveneMeeting",
  policy: "iep-meeting.conveneMeeting",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.conveneMeeting",
    );
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "iep-meeting.conveneMeeting") };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      { type: "convene_meeting", at: new Date().toISOString() },
      ctx,
    );
  },
});

export const consensusReachedAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "consensusReached",
  policy: "iep-meeting.consensusReached",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.consensusReached",
    );
  },
  validateInput(raw) {
    return {
      workflowId: requireWorkflowId(raw, "iep-meeting.consensusReached"),
    };
  },
  async handler(input, ctx) {
    return advance(input.workflowId, { type: "consensus_reached" }, ctx);
  },
});

export const signAgreementAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "signAgreement",
  policy: "iep-meeting.signAgreement",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.signAgreement",
    );
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "iep-meeting.signAgreement") };
  },
  async handler(input, ctx) {
    const result = await advance(
      input.workflowId,
      { type: "sign_agreement", at: new Date().toISOString() },
      ctx,
    );
    // On entry to adjourned_recording, provision the IEP signature
    // requirements so the signers can commit on the IEP body. Sibling
    // dispatch: iep owns the artifact + its signatures, iep-meeting
    // owns the lifecycle. iep.openSigning is idempotent + open-policy.
    if (result.toState === "adjourned_recording") {
      const wf = ctx.deps.workflows.getWorkflow(input.workflowId);
      if (wf !== undefined) {
        // Thread the adjourned ARD's id through — openSigning provisions
        // from THIS ARD's participants, not an arbitrary ARD on the matter.
        await ctx.actions.run("iep.openSigning", {
          matterId: wf.matterId,
          workflowId: input.workflowId,
        });
      }
    }
    return result;
  },
});

export const disagreeAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "disagree",
  policy: "iep-meeting.disagree",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.disagree",
    );
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "iep-meeting.disagree") };
  },
  async handler(input, ctx) {
    const now = new Date();
    // Federal default recess window: 10 calendar days. States can
    // tighten via the iep.timelines config layer later.
    const endsAt = new Date(now.getTime() + 10 * 86_400_000);
    return advance(
      input.workflowId,
      {
        type: "disagree",
        startedAt: now.toISOString(),
        endsAt: endsAt.toISOString(),
      },
      ctx,
    );
  },
});

export const reconveneAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "reconvene",
  policy: "iep-meeting.reconvene",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.reconvene",
    );
  },
  validateInput(raw) {
    return { workflowId: requireWorkflowId(raw, "iep-meeting.reconvene") };
  },
  async handler(input, ctx) {
    return advance(input.workflowId, { type: "reconvene" }, ctx);
  },
});

export const forceImplementationAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "forceImplementation",
  policy: "iep-meeting.forceImplementation",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.forceImplementation",
    );
  },
  validateInput(raw) {
    return {
      workflowId: requireWorkflowId(raw, "iep-meeting.forceImplementation"),
    };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      { type: "force_implementation", at: new Date().toISOString() },
      ctx,
    );
  },
});

export const finalizeForcedAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "finalizeForced",
  policy: "iep-meeting.finalizeForced",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.finalizeForced",
    );
  },
  validateInput(raw) {
    return {
      workflowId: requireWorkflowId(raw, "iep-meeting.finalizeForced"),
    };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      { type: "finalize_forced", at: new Date().toISOString() },
      ctx,
    );
  },
});

export interface AdoptAsTransferredInput {
  readonly workflowId: string;
  readonly priorDistrict: string;
}

export const adoptAsTransferredAction = defineServerAction<
  AdoptAsTransferredInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "adoptAsTransferred",
  policy: "iep-meeting.adoptAsTransferred",
  targetShape: {
    workflowId: "string",
    priorDistrict: "string",
    matterId: "string",
  },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return {
      ...workflowTarget(
        ctx.deps.workflows,
        input.workflowId,
        "iep-meeting.adoptAsTransferred",
      ),
      priorDistrict: input.priorDistrict,
    };
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(
      raw,
      "iep-meeting.adoptAsTransferred",
    );
    const r = raw as Record<string, unknown>;
    const priorDistrict = r["priorDistrict"];
    if (typeof priorDistrict !== "string" || priorDistrict.length === 0) {
      throw new Error("iep-meeting.adoptAsTransferred: priorDistrict required");
    }
    return { workflowId, priorDistrict };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      {
        type: "adopt_as_transferred",
        at: new Date().toISOString(),
        priorDistrict: input.priorDistrict,
      },
      ctx,
    );
  },
});

export interface SupersedeInput {
  readonly workflowId: string;
  readonly bySupersedingVersionId: string;
}

export const supersedeAction = defineServerAction<
  SupersedeInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "supersede",
  policy: "iep-meeting.supersede",
  targetShape: {
    workflowId: "string",
    bySupersedingVersionId: "string",
    matterId: "string",
  },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return {
      ...workflowTarget(
        ctx.deps.workflows,
        input.workflowId,
        "iep-meeting.supersede",
      ),
      bySupersedingVersionId: input.bySupersedingVersionId,
    };
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "iep-meeting.supersede");
    const r = raw as Record<string, unknown>;
    const bySupersedingVersionId = r["bySupersedingVersionId"];
    if (
      typeof bySupersedingVersionId !== "string" ||
      bySupersedingVersionId.length === 0
    ) {
      throw new Error(
        "iep-meeting.supersede: bySupersedingVersionId required",
      );
    }
    return { workflowId, bySupersedingVersionId };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      {
        type: "supersede",
        at: new Date().toISOString(),
        bySupersedingVersionId: input.bySupersedingVersionId,
      },
      ctx,
    );
  },
});

// Signatures-complete event — fired by iep.signAsRole when the last
// required signature lands on the IEP body. Not directly invokable by
// users (no UI button); guarded by an open policy so only inter-plugin
// orchestration uses it.
export const signaturesCompleteAction = defineServerAction<
  WorkflowIdInput,
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "signaturesComplete",
  // Open policy — dispatched by the sibling iep plugin (iep.signAsRole)
  // once every required signature is in, not by a UI persona. Each
  // sign verb is itself role-gated; this transition is the downstream
  // effect of the final one.
  policy: { kind: "open", reason: "fired by sibling iep.signAsRole when all signatures collected" },
  targetShape: { workflowId: "string" },
  deps: ARD_DEPS,
  validateInput(raw) {
    return {
      workflowId: requireWorkflowId(raw, "iep-meeting.signaturesComplete"),
    };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      { type: "signatures_complete", at: new Date().toISOString() },
      ctx,
    );
  },
});

export const recordAttendanceAction = defineServerAction<
  {
    readonly workflowId: string;
    readonly participant: ParticipantRecord;
  },
  AdvanceArdResult,
  typeof ARD_DEPS
>({
  name: "recordAttendance",
  policy: "iep-meeting.recordAttendance",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  async normalize(input, ctx) {
    return workflowTarget(
      ctx.deps.workflows,
      input.workflowId,
      "iep-meeting.recordAttendance",
    );
  },
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "iep-meeting.recordAttendance");
    const r = raw as Record<string, unknown>;
    // Validate the participant (personId + a known requiredRole) before
    // it can count toward the §300.321 convene quorum — a spoofed/typo'd
    // role must not be recorded as attendance.
    const participant = validateParticipant(
      r["participant"],
      "iep-meeting.recordAttendance",
    );
    return { workflowId, participant };
  },
  async handler(input, ctx) {
    return advance(
      input.workflowId,
      { type: "record_attendance", participant: input.participant },
      ctx,
    );
  },
});

// Convenience: a workflow needs to exist before any action can target
// it. Plugin/'s createMeeting is the analog. Creates an ARD workflow
// in state="proposed" on the named matter.
export interface CreateArdInput {
  readonly workflowId: string;
  readonly matterId: string;
  readonly requiredRoles: readonly RequiredRole[];
  readonly participants?: readonly ParticipantRecord[];
  readonly scheduledAt?: string;
}

export const createArdAction = defineServerAction<
  CreateArdInput,
  { readonly workflowId: string },
  typeof ARD_DEPS
>({
  name: "createArd",
  policy: "iep-meeting.createArd",
  targetShape: { workflowId: "string", matterId: "string" },
  deps: ARD_DEPS,
  validateInput(raw) {
    const workflowId = requireWorkflowId(raw, "iep-meeting.createArd");
    const r = raw as Record<string, unknown>;
    const matterId = r["matterId"];
    if (typeof matterId !== "string" || matterId.length === 0) {
      throw new Error("iep-meeting.createArd: matterId required");
    }
    const requiredRoles = r["requiredRoles"];
    if (!Array.isArray(requiredRoles)) {
      throw new Error("iep-meeting.createArd: requiredRoles must be array");
    }
    // Validate ELEMENTS, not just the array — an invalid role (e.g. a
    // "sped_teacher" typo for "special_ed_teacher") would otherwise be
    // cast straight through and produce an ARD whose quorum can never be
    // met (no participant ever carries that role).
    const validRoles = new Set<string>(REQUIRED_ROLES);
    for (const role of requiredRoles) {
      if (typeof role !== "string" || !validRoles.has(role)) {
        throw new Error(
          `iep-meeting.createArd: invalid requiredRole "${String(role)}" — must be one of ${REQUIRED_ROLES.join(", ")}`,
        );
      }
    }
    const participants = r["participants"];
    const scheduledAt = r["scheduledAt"];
    const out: CreateArdInput = {
      workflowId,
      matterId,
      requiredRoles: requiredRoles as readonly RequiredRole[],
      ...(Array.isArray(participants)
        ? {
            participants: participants.map((p) =>
              validateParticipant(p, "iep-meeting.createArd"),
            ),
          }
        : {}),
      ...(typeof scheduledAt === "string" ? { scheduledAt } : {}),
    };
    return out;
  },
  async handler(input, ctx): Promise<{ readonly workflowId: string }> {
    const workflows: WorkflowApi = ctx.deps.workflows;
    workflows.createWorkflow({
      id: input.workflowId,
      matterId: input.matterId,
      type: "ard",
      machineId: ARD_MACHINE_ID,
      state: "proposed",
      requiredRoles: input.requiredRoles,
      ...(input.participants !== undefined
        ? { participants: input.participants }
        : {}),
      ...(input.scheduledAt !== undefined
        ? { scheduledAt: input.scheduledAt }
        : {}),
    });
    return { workflowId: input.workflowId };
  },
});
