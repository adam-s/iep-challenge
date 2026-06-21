/**
 * The ARD lifecycle tRPC router (§300.322). createArd makes the workflow; the
 * rest advance its machine. Compliance gates are router PRE-CHECKS over the
 * trusted workflow row:
 *   - conveneMeeting → §300.321 QUORUM (each required role attended/excused-with-agreement),
 *   - disagree → §300.530 recess carve-outs (no recess during active danger / expellable offense).
 * recordAttendance updates the workflow's participants (not a state change).
 * signAgreement advances to adjourned_recording AND provisions signature slots on
 * the matter's IEP document from the ARD participants (the iep-meeting→iep half
 * of the old cycle, done directly via documentService — no call into iep).
 *
 * `completeArdSignatures` (exported) is how the iep plugin advances the ARD to
 * `active` once every signature lands — iep imports it (acyclic: iep → iep-meeting).
 */
import { randomUUID } from "node:crypto";
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DeadlinesService,
  type DrizzleClient,
  type Policy,
  type Principal,
} from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import type { WorkflowService } from "@keystone/plugin-workflow-backend";
import { validateParticipant, type ParticipantRecord, type RequiredRole } from "@keystone/plugin-workflow-common";
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { matterReadPolicy } from "@keystone/plugin-matter-common";
import {
  AdoptAsTransferredInput,
  ARD_MACHINE_ID,
  ANNUAL_REVIEW_CLOCK,
  ANNUAL_REVIEW_DAYS,
  ARD_TOPIC,
  ARD_WORKFLOW_TYPE,
  ArdIdInput,
  isOperativeArdState,
  PARENT_RESPONSE_CLOCK,
  PARENT_RESPONSE_DAYS,
  ardAdoptPolicy,
  ardConsensusPolicy,
  ardConvenePolicy,
  ardCreatePolicy,
  ardDisagreePolicy,
  ardFinalizeForcedPolicy,
  ardForceImplementationPolicy,
  ardReconvenePolicy,
  ardRecordAttendancePolicy,
  ardSendNoticePolicy,
  ardSignAgreementPolicy,
  ardSupersedePolicy,
  ardWaiveNoticePolicy,
  ardWaiveRecessPolicy,
  CreateArdInput,
  DisagreeInput,
  hasQuorum,
  RecordAttendanceInput,
  SupersedeInput,
  type ArdState,
  type ArdView,
} from "@keystone/plugin-iep-meeting-common";
import type { ArdEvent } from "./ardFlow.js";
import type { TimelineEnvelope } from "@keystone/plugin-messages-core-common";
import { ardFlowMachine } from "./ardFlow.js";

/**
 * Advance the ARD machine + mirror its state to the workflow row + audit, in one
 * transaction. Shared by this router and by the iep plugin (signatures_complete).
 * Returns the new state; throws CONFLICT if the event doesn't apply.
 */
/** A family-visible milestone sentence for the Change timeline. */
const fam = (title: string, detail?: string): TimelineEnvelope => ({
  visibility: "family",
  title,
  ...(detail !== undefined ? { detail } : {}),
});

export function advanceArd(
  args: {
    readonly db: DrizzleClient;
    readonly flowStore: FlowStore;
    readonly workflows: WorkflowService;
    readonly auditor: AuditorService;
    readonly deadlines: DeadlinesService;
  },
  workflowId: string,
  event: ArdEvent,
  action: string,
  timeline: TimelineEnvelope,
  principalId: string,
  /** Metadata merged into the SAME transaction as the advance (kept atomic). */
  metadataPatch?: Readonly<Record<string, unknown>>,
): ArdState {
  return args.db.transaction((): ArdState => {
    const wf = args.workflows.getWorkflow(workflowId);
    if (wf === undefined || wf.type !== ARD_WORKFLOW_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `ARD "${workflowId}" not found` });
    }
    const advanced = args.flowStore.send(ardFlowMachine, workflowId, event);
    if (!advanced.changed) {
      throw new TRPCError({ code: "CONFLICT", message: `cannot ${event.type} an ARD in state "${wf.state}"` });
    }
    args.workflows.updateWorkflow(workflowId, {
      state: advanced.state,
      ...(metadataPatch !== undefined ? { metadata: { ...wf.metadata, ...metadataPatch } } : {}),
    });
    // §300.324(b) annual-review clock, in the SAME transaction as the advance:
    // entering an OPERATIVE state (active / active_with_exceptions — any path:
    // signatures, forced, transferred) arms it; leaving one satisfies it.
    const wasOperative = isOperativeArdState(wf.state);
    const nowOperative = isOperativeArdState(advanced.state);
    if (nowOperative && !wasOperative) {
      args.deadlines.arm({
        targetId: workflowId,
        clockId: ANNUAL_REVIEW_CLOCK,
        channel: "iep-meeting",
        dueAt: new Date(Date.now() + ANNUAL_REVIEW_DAYS * 86_400_000).toISOString(),
        topic: ARD_TOPIC,
        notice: { visibility: "family", title: "Annual review due", detail: "An IEP must be reviewed at least once a year" },
      });
      // ONE operative cycle per matter: a new cycle going into force SUPERSEDES
      // any prior operative ARD in the SAME transaction (the amendment cycle's
      // hand-off), and retires every sibling's pending review clock (else a
      // stale clock on a replaced cycle fires a spurious family-visible lapse).
      for (const sibling of args.workflows.listWorkflowsForMatter(wf.matterId)) {
        if (sibling.id === workflowId || sibling.type !== ARD_WORKFLOW_TYPE) continue;
        if (isOperativeArdState(sibling.state)) {
          const sup = args.flowStore.send(ardFlowMachine, sibling.id, { type: "supersede" });
          if (sup.changed) {
            args.workflows.updateWorkflow(sibling.id, { state: sup.state });
            args.auditor.emit({
              channel: "iep-meeting",
              action: "superseded",
              principalId,
              targetId: sibling.id,
              payload: { timeline: fam("Replaced by a new IEP") },
            });
          }
        }
        args.deadlines.satisfy(sibling.id, ANNUAL_REVIEW_CLOCK);
      }
    } else if (wasOperative && !nowOperative) {
      args.deadlines.satisfy(workflowId, ANNUAL_REVIEW_CLOCK);
    }
    // ANY exit from the signing window moots the parent-response clock (the
    // outcome — agree/exceptions/decline/forced — IS the response or overrides it).
    if (wf.state === "adjourned_recording" && advanced.state !== "adjourned_recording") {
      args.deadlines.satisfy(workflowId, PARENT_RESPONSE_CLOCK);
    }
    args.auditor.emit({ channel: "iep-meeting", action, principalId, targetId: workflowId, payload: { timeline } });
    return advanced.state as ArdState;
  });
}

/**
 * The §300.300 parent-response outcome — the PARENT's signing posture, which
 * picks the signing window's exit: agree → active; agree_with_exceptions →
 * active_with_exceptions (accepted portions implement now); disagree → rejected.
 */
export type SignaturesOutcome = "agree" | "agree_with_exceptions" | "disagree";

const COMPLETION_BY_OUTCOME: Readonly<Record<SignaturesOutcome, { event: ArdEvent; action: string; timeline: TimelineEnvelope }>> = {
  agree: { event: { type: "signatures_complete" }, action: "signatures_complete", timeline: fam("All signatures received") },
  agree_with_exceptions: {
    event: { type: "signatures_complete_with_exceptions" },
    action: "signatures_complete_with_exceptions",
    timeline: fam("Signed — with noted exceptions", "The agreed-to parts of the plan begin now"),
  },
  disagree: { event: { type: "signatures_rejected" }, action: "signatures_rejected", timeline: fam("The family declined this IEP") },
};

/**
 * Advance an adjourned_recording ARD to its outcome state once all IEP signatures
 * are in — `outcome` is the parent's posture (the §300.300 response decides the
 * exit; staff postures are recorded dissent, never a veto). Exported for the iep
 * plugin to call on its last signature — the iep→iep-meeting half of the old
 * cycle, with iep depending on iep-meeting (not the reverse).
 */
export function completeArdSignatures(
  args: {
    readonly db: DrizzleClient;
    readonly flowStore: FlowStore;
    readonly workflows: WorkflowService;
    readonly auditor: AuditorService;
    readonly deadlines: DeadlinesService;
  },
  ardWorkflowId: string,
  principalId: string,
  outcome: SignaturesOutcome,
): ArdState {
  const completion = COMPLETION_BY_OUTCOME[outcome];
  return advanceArd(args, ardWorkflowId, completion.event, completion.action, completion.timeline, principalId);
}

export interface ArdRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly workflows: WorkflowService;
  readonly documents: DocumentService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly deadlines: DeadlinesService;
  readonly onChanged?: () => void;
}

export function createArdRouter(deps: ArdRouterDeps) {
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireArd = (workflowId: string) => {
    const wf = deps.workflows.getWorkflow(workflowId);
    if (wf === undefined || wf.type !== ARD_WORKFLOW_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `ARD "${workflowId}" not found` });
    }
    return wf;
  };

  const view = (workflowId: string): ArdView => {
    const wf = requireArd(workflowId);
    return {
      id: wf.id,
      matterId: wf.matterId,
      state: wf.state as ArdState,
      requiredRoles: wf.requiredRoles,
      participants: wf.participants,
      quorumMet: hasQuorum(wf.requiredRoles, wf.participants),
    };
  };

  const advance = (
    workflowId: string,
    event: ArdEvent,
    action: string,
    timeline: TimelineEnvelope,
    principal: Principal,
    metadataPatch?: Readonly<Record<string, unknown>>,
  ): ArdView => {
    advanceArd(deps, workflowId, event, action, timeline, principal.id, metadataPatch);
    try {
      deps.onChanged?.();
    } catch {
      // committed; realtime is fire-and-forget
    }
    return view(workflowId);
  };

  return router({
    getArd: protectedProcedure.input(ArdIdInput).query(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      const decision = deps.accessControl.canPerform(
        matterReadPolicy,
        { matterId: wf.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.workflowId);
    }),

    createArd: protectedProcedure.input(CreateArdInput).mutation(({ ctx, input }): ArdView => {
      enforce(ardCreatePolicy, input.matterId, ctx.principal);
      // §300.321(a)(1): the parents ARE the team — an ARD without a parent on
      // the required roster could complete signatures with no parent response,
      // fabricating §300.300 consent (the completion path also fails closed).
      if (!input.requiredRoles.includes("parent")) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "an ARD's required roles must include the parent (§300.321(a)(1))" });
      }
      const id = randomUUID();
      return deps.db.transaction((): ArdView => {
        deps.workflows.createWorkflow({
          id,
          matterId: input.matterId,
          type: ARD_WORKFLOW_TYPE,
          machineId: ARD_MACHINE_ID,
          state: "proposed",
          requiredRoles: input.requiredRoles,
          participants: [],
          ...(input.scheduledAt !== undefined ? { scheduledAt: input.scheduledAt } : {}),
          metadata: {
            activePhysicalDanger: input.activePhysicalDanger ?? false,
            expellableOffense: input.expellableOffense ?? false,
          },
        });
        deps.auditor.emit({ channel: "iep-meeting", action: "ard_created", principalId: ctx.principal.id, targetId: id, payload: { timeline: fam("IEP meeting proposed") } });
        return view(id);
      });
    }),

    recordAttendance: protectedProcedure.input(RecordAttendanceInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardRecordAttendancePolicy, wf.matterId, ctx.principal);
      // The attendance roster is the §300.321 quorum/attestation record — it can
      // only be edited while the meeting is still live. Once the ARD has adjourned
      // to signing or gone active/forced/superseded, the record is sealed.
      if (wf.state === "adjourned_recording" || wf.state === "active" || wf.state === "forced_implementation" || wf.state === "superseded") {
        throw new TRPCError({ code: "CONFLICT", message: `cannot edit attendance — the ARD is "${wf.state}" (record sealed)` });
      }
      // Validate the §300.321 quorum-relevant fields, then merge into the row's
      // participants (replace any prior record for the same person+role).
      const p = validateParticipant(input.participant, "iep-meeting.recordAttendance");
      const others = wf.participants.filter((x) => !(x.personId === p.personId && x.requiredRole === p.requiredRole));
      deps.workflows.updateWorkflow(input.workflowId, { participants: [...others, p] as readonly ParticipantRecord[] });
      deps.auditor.emit({ channel: "iep-meeting", action: "attendance_recorded", principalId: ctx.principal.id, targetId: input.workflowId, payload: { timeline: fam("Meeting attendance recorded") } });
      return view(input.workflowId);
    }),

    sendNotice: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardSendNoticePolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "send_notice" }, "notice_sent", fam("Meeting notice sent"), ctx.principal);
    }),

    waiveNoticeWindow: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardWaiveNoticePolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "waive_5_day_notice" }, "notice_waived", fam("Meeting notice waived"), ctx.principal);
    }),

    conveneMeeting: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardConvenePolicy, wf.matterId, ctx.principal);
      // §300.321 QUORUM floor — every required role must be present/excused-with-agreement.
      if (!hasQuorum(wf.requiredRoles, wf.participants)) {
        const missing = wf.requiredRoles.filter(
          (role: RequiredRole) =>
            !wf.participants.some(
              (p) => p.requiredRole === role && (p.attendedAt !== undefined || p.excused?.agreementOnFile === true),
            ),
        );
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `cannot convene — §300.321 quorum not met; missing required role(s): ${missing.join(", ")}`,
        });
      }
      return advance(input.workflowId, { type: "convene_meeting" }, "convened", fam("Meeting convened"), ctx.principal);
    }),

    consensusReached: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardConsensusPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "consensus_reached" }, "consensus_reached", fam("Team reached consensus"), ctx.principal);
    }),

    disagree: protectedProcedure.input(DisagreeInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardDisagreePolicy, wf.matterId, ctx.principal);
      // §300.530(b)/(g): no recess during an active-danger / expellable-offense matter.
      const meta = wf.metadata;
      if (meta["activePhysicalDanger"] === true || meta["expellableOffense"] === true) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "cannot recess — §300.530 carve-out (active danger / expellable offense); force implementation instead",
        });
      }
      return deps.db.transaction((): ArdView => {
        const advanced = deps.flowStore.send(ardFlowMachine, input.workflowId, { type: "disagree" });
        if (!advanced.changed) {
          throw new TRPCError({ code: "CONFLICT", message: `cannot disagree an ARD in state "${wf.state}"` });
        }
        deps.workflows.updateWorkflow(input.workflowId, {
          state: advanced.state,
          recessStartedAt: input.recessStartedAt,
          recessEndsAt: input.recessEndsAt,
        });
        deps.auditor.emit({ channel: "iep-meeting", action: "recessed", principalId: ctx.principal.id, targetId: input.workflowId, payload: { timeline: fam("Meeting recessed") } });
        return view(input.workflowId);
      });
    }),

    waiveRecess: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardWaiveRecessPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "waive_recess" }, "recess_waived", fam("Recess waived"), ctx.principal);
    }),

    reconvene: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardReconvenePolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "reconvene" }, "reconvened", fam("Meeting reconvened"), ctx.principal);
    }),

    forceImplementation: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardForceImplementationPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "force_implementation" }, "forced_implementation", fam("Moving forward without full agreement"), ctx.principal);
    }),

    finalizeForced: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardFinalizeForcedPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "finalize_forced" }, "finalized_forced", fam("Implementation finalized"), ctx.principal);
    }),

    adoptAsTransferred: protectedProcedure.input(AdoptAsTransferredInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardAdoptPolicy, wf.matterId, ctx.principal);
      // metadata committed atomically WITH the advance (else a lost write leaves
      // an active transferred-ARD with no priorDistrict).
      return advance(input.workflowId, { type: "adopt_as_transferred" }, "adopted_as_transferred", fam("IEP adopted from a previous district"), ctx.principal, {
        transferInPriorDistrict: input.priorDistrict,
      });
    }),

    supersede: protectedProcedure.input(SupersedeInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardSupersedePolicy, wf.matterId, ctx.principal);
      // metadata committed atomically WITH the advance (else the supersession
      // pointer is orphaned).
      return advance(input.workflowId, { type: "supersede" }, "superseded", fam("Replaced by a new IEP"), ctx.principal, {
        supersededByVersionId: input.bySupersedingVersionId,
      });
    }),

    signAgreement: protectedProcedure.input(ArdIdInput).mutation(({ ctx, input }): ArdView => {
      const wf = requireArd(input.workflowId);
      enforce(ardSignAgreementPolicy, wf.matterId, ctx.principal);
      // ONE open signing window per matter: signAsRole resolves the window by
      // state and the doc-share/clock writes below assume one — a second
      // concurrent adjournment would leave one window unservable forever.
      const otherOpen = deps.workflows
        .listWorkflowsForMatter(wf.matterId)
        .some((w) => w.id !== wf.id && w.type === ARD_WORKFLOW_TYPE && w.state === "adjourned_recording");
      if (otherOpen) {
        throw new TRPCError({ code: "CONFLICT", message: "another ARD on this matter is already collecting signatures" });
      }
      return deps.db.transaction((): ArdView => {
        const advanced = deps.flowStore.send(ardFlowMachine, input.workflowId, { type: "sign_agreement" });
        if (!advanced.changed) {
          throw new TRPCError({ code: "CONFLICT", message: `cannot sign_agreement an ARD in state "${wf.state}"` });
        }
        deps.workflows.updateWorkflow(input.workflowId, { state: advanced.state });
        // Provision IEP signature slots from THIS ARD's participants (iep-meeting→iep,
        // done directly — no call into iep). Find the matter's newest IEP document.
        const iep = deps.documents
          .listDocumentsForMatter(wf.matterId)
          .filter((d) => d.type === "iep")[0]; // listDocumentsForMatter is newest-updated first
        if (iep !== undefined) {
          for (const p of wf.participants) {
            deps.documents.createSignatureRequirement({ documentId: iep.id, partyId: p.personId, role: p.requiredRole });
          }
          // The share moment: adjourning for signatures PRESENTS the IEP to the
          // family (POST_SHARE_STATES includes pending_signatures) — without this,
          // the parent cannot read the very document they must sign. On an
          // AMENDMENT cycle this flips an active IEP back to pending_signatures:
          // the conversation tracks the new proposal, while stay-put (the prior
          // signed version remains in force) is carried by the prior ARD staying
          // operative until the new cycle completes.
          deps.documents.updateDocumentState(iep.id, "pending_signatures");
        }
        // The §300.300 sign-and-return window: 30 days for the parent's response,
        // armed with the adjournment. Satisfied by the parent's signature (any
        // posture) or any exit from the window; the lapse FLAGS the timeline —
        // promoting it to the implicit-reject TRANSITION is a deliberate,
        // human-signed step (the per-clock promotion rule).
        deps.deadlines.arm({
          targetId: input.workflowId,
          clockId: PARENT_RESPONSE_CLOCK,
          channel: "iep-meeting",
          dueAt: new Date(Date.now() + PARENT_RESPONSE_DAYS * 86_400_000).toISOString(),
          topic: ARD_TOPIC,
          notice: { visibility: "family", title: "IEP response overdue", detail: "The IEP was not signed and returned within 30 days" },
        });
        deps.auditor.emit({ channel: "iep-meeting", action: "agreement_signed", principalId: ctx.principal.id, targetId: input.workflowId, payload: { timeline: fam("Meeting adjourned — signatures requested") } });
        return view(input.workflowId);
      });
    }),
  });
}

export type ArdRouter = ReturnType<typeof createArdRouter>;
