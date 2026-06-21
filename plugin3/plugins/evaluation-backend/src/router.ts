/**
 * The evaluation tRPC router (FLOW). propose creates the workflow; the rest
 * advance it. Two novelties beyond the FLOW pattern:
 *   - skipReed is gated to INITIAL evaluations (a BAD_REQUEST pre-check + the
 *     machine guard backstop);
 *   - handOffToEligibility advances to the terminal handoff AND idempotently
 *     SPAWNS an eligibility workflow row (the evaluation→eligibility edge),
 *     all in the same transaction so a failed spawn rolls back the handoff.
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
import type { Workflow } from "@keystone/plugin-workflow-common";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { matterReadPolicy } from "@keystone/plugin-matter-common";
import { ELIGIBILITY_MACHINE_ID, ELIGIBILITY_WORKFLOW_TYPE } from "@keystone/plugin-eligibility-common";
import {
  CompleteReedInput,
  DetermineNoMoreDataInput,
  EVALUATION_MACHINE_ID,
  EVALUATION_REPORT_CLOCK,
  EVALUATION_REPORT_DAYS,
  EVALUATION_TOPIC,
  EVALUATION_WORKFLOW_TYPE,
  EvaluationIdInput,
  evaluationCompleteReedPolicy,
  evaluationConsentGrantedPolicy,
  evaluationConsentRefusedPolicy,
  evaluationDetermineNoMoreDataPolicy,
  evaluationHandOffPolicy,
  evaluationProposePolicy,
  evaluationSkipReedPolicy,
  evaluationStartReedPolicy,
  evaluationSubmitReportPolicy,
  evaluationWithdrawPolicy,
  HandOffToEligibilityInput,
  ListEvaluationsInput,
  ProposeEvaluationInput,
  SkipReedInput,
  SubmitReportInput,
  type EvaluationKind,
  type EvaluationState,
  type EvaluationView,
} from "@keystone/plugin-evaluation-common";
import type { TimelineEnvelope } from "@keystone/plugin-messages-core-common";
import type { EvaluationEvent } from "./evaluationFlow.js";
import { evaluationFlowMachine } from "./evaluationFlow.js";

/** A family-visible milestone sentence (the evaluation pipeline is family-facing). */
const fam = (title: string, detail?: string): TimelineEnvelope => ({
  visibility: "family",
  title,
  ...(detail !== undefined ? { detail } : {}),
});

export interface EvaluationRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly workflows: WorkflowService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly deadlines: DeadlinesService;
  readonly onChanged?: () => void;
}

export function createEvaluationRouter(deps: EvaluationRouterDeps) {
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireEvaluation = (workflowId: string) => {
    const wf = deps.workflows.getWorkflow(workflowId);
    if (wf === undefined || wf.type !== EVALUATION_WORKFLOW_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `evaluation "${workflowId}" not found` });
    }
    return wf;
  };

  const viewOf = (wf: Workflow): EvaluationView => {
    const meta = wf.metadata;
    const str = (k: string) => (typeof meta[k] === "string" ? (meta[k] as string) : undefined);
    const consentWorkflowId = str("consentWorkflowId");
    const handedOffEligibilityWorkflowId = str("handedOffEligibilityWorkflowId");
    return {
      id: wf.id,
      matterId: wf.matterId,
      state: wf.state as EvaluationState,
      kind: str("kind") as EvaluationKind,
      summary: str("summary") ?? "",
      ...(consentWorkflowId !== undefined ? { consentWorkflowId } : {}),
      ...(handedOffEligibilityWorkflowId !== undefined ? { handedOffEligibilityWorkflowId } : {}),
    };
  };
  const view = (workflowId: string): EvaluationView => viewOf(requireEvaluation(workflowId));

  /**
   * Advance + mirror + audit atomically. `extra` runs INSIDE the same
   * transaction after the advance (used by handoff to spawn eligibility), so a
   * throw there rolls back the advance too.
   */
  const advance = (
    workflowId: string,
    event: EvaluationEvent,
    action: string,
    timeline: TimelineEnvelope,
    principal: Principal,
    metaPatch: Readonly<Record<string, unknown>> | undefined,
    extra?: (wfMatterId: string) => void,
  ): EvaluationView => {
    const result = deps.db.transaction((): EvaluationView => {
      const wf = requireEvaluation(workflowId);
      const advanced = deps.flowStore.send(evaluationFlowMachine, workflowId, event);
      if (!advanced.changed) {
        throw new TRPCError({ code: "CONFLICT", message: `cannot ${event.type} an evaluation in state "${wf.state}"` });
      }
      const metadata = metaPatch !== undefined ? { ...wf.metadata, ...metaPatch } : wf.metadata;
      deps.workflows.updateWorkflow(workflowId, { state: advanced.state, metadata });
      // Carry the action's own data (the REED note, the report summary — it rides on
      // the machine event) into the audit payload, so the Change timeline can show it.
      const ev = event as Record<string, unknown>;
      const payload =
        typeof ev["summary"] === "string" ? { summary: ev["summary"] } : typeof ev["note"] === "string" ? { note: ev["note"] } : undefined;
      deps.auditor.emit({ channel: "evaluation", action, principalId: principal.id, targetId: workflowId, payload: { ...(payload ?? {}), timeline } });
      extra?.(wf.matterId);
      return view(workflowId);
    });
    try {
      deps.onChanged?.();
    } catch {
      // committed; realtime is fire-and-forget
    }
    return result;
  };

  return router({
    getEvaluation: protectedProcedure.input(EvaluationIdInput).query(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      const decision = deps.accessControl.canPerform(
        matterReadPolicy,
        { matterId: wf.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.workflowId);
    }),

    listEvaluations: protectedProcedure.input(ListEvaluationsInput).query(({ ctx, input }): readonly EvaluationView[] => {
      const decision = deps.accessControl.canPerform(matterReadPolicy, { matterId: input.matterId }, ctx.principal, deps.directory.edgesForSubject(ctx.principal.id));
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return deps.workflows.listWorkflowsForMatter(input.matterId).filter((w) => w.type === EVALUATION_WORKFLOW_TYPE).map(viewOf);
    }),

    propose: protectedProcedure.input(ProposeEvaluationInput).mutation(({ ctx, input }): EvaluationView => {
      enforce(evaluationProposePolicy, input.matterId, ctx.principal);
      const id = randomUUID();
      const result = deps.db.transaction((): EvaluationView => {
        deps.workflows.createWorkflow({
          id,
          matterId: input.matterId,
          type: EVALUATION_WORKFLOW_TYPE,
          machineId: EVALUATION_MACHINE_ID,
          state: "proposed",
          metadata: { kind: input.kind, summary: input.summary },
        });
        deps.auditor.emit({ channel: "evaluation", action: "proposed", principalId: ctx.principal.id, targetId: id, payload: { summary: input.summary, timeline: fam("Evaluation proposed", input.summary) } });
        return view(id);
      });
      // Publish AFTER commit so the matter-wide views (timeline tree, journey) and a
      // second open tab refetch — a creation must signal, not just advances.
      try {
        deps.onChanged?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return result;
    }),

    startReed: protectedProcedure.input(EvaluationIdInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationStartReedPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "start_reed", at: new Date().toISOString() }, "reed_started", fam("Review of existing data started"), ctx.principal, undefined);
    }),

    skipReed: protectedProcedure.input(SkipReedInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationSkipReedPolicy, wf.matterId, ctx.principal);
      const kind = typeof wf.metadata["kind"] === "string" ? (wf.metadata["kind"] as string) : "";
      // §300.305: REED may only be skipped for an initial evaluation.
      if (kind !== "initial") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "REED may only be skipped for an initial evaluation" });
      }
      const event: EvaluationEvent = {
        type: "skip_reed",
        at: new Date().toISOString(),
        kind,
        ...(input.consentWorkflowId !== undefined ? { consentWorkflowId: input.consentWorkflowId } : {}),
      };
      return advance(
        input.workflowId,
        event,
        "reed_skipped",
        fam("Review of existing data skipped"),
        ctx.principal,
        input.consentWorkflowId !== undefined ? { consentWorkflowId: input.consentWorkflowId } : undefined,
      );
    }),

    completeReed: protectedProcedure.input(CompleteReedInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationCompleteReedPolicy, wf.matterId, ctx.principal);
      const event: EvaluationEvent = {
        type: "complete_reed",
        at: new Date().toISOString(),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.consentWorkflowId !== undefined ? { consentWorkflowId: input.consentWorkflowId } : {}),
      };
      return advance(
        input.workflowId,
        event,
        "reed_completed",
        fam("Review of existing data completed", input.note),
        ctx.principal,
        input.consentWorkflowId !== undefined ? { consentWorkflowId: input.consentWorkflowId } : undefined,
      );
    }),

    determineNoMoreData: protectedProcedure.input(DetermineNoMoreDataInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationDetermineNoMoreDataPolicy, wf.matterId, ctx.principal);
      const event: EvaluationEvent = {
        type: "determine_no_more_data",
        at: new Date().toISOString(),
        ...(input.note !== undefined ? { note: input.note } : {}),
      };
      return advance(input.workflowId, event, "no_more_data", fam("No additional data needed"), ctx.principal, undefined);
    }),

    consentGranted: protectedProcedure.input(EvaluationIdInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationConsentGrantedPolicy, wf.matterId, ctx.principal);
      return advance(
        input.workflowId,
        { type: "consent_granted", at: new Date().toISOString() },
        "consent_granted",
        fam("Consent to evaluate granted"),
        ctx.principal,
        undefined,
        // §300.301(c) — consent starts the evaluation-completion clock, in the
        // same transaction; the lapse sentence is authored now.
        () =>
          deps.deadlines.arm({
            targetId: input.workflowId,
            clockId: EVALUATION_REPORT_CLOCK,
            channel: "evaluation",
            dueAt: new Date(Date.now() + EVALUATION_REPORT_DAYS * 86_400_000).toISOString(),
            topic: EVALUATION_TOPIC,
            notice: { visibility: "family", title: "Evaluation past due", detail: `Not completed within ${EVALUATION_REPORT_DAYS} days of consent` },
          }),
      );
    }),

    consentRefused: protectedProcedure.input(EvaluationIdInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationConsentRefusedPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "consent_refused", at: new Date().toISOString() }, "consent_refused", fam("Consent to evaluate refused"), ctx.principal, undefined);
    }),

    submitReport: protectedProcedure.input(SubmitReportInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationSubmitReportPolicy, wf.matterId, ctx.principal);
      const event: EvaluationEvent = {
        type: "submit_report",
        at: new Date().toISOString(),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
      };
      return advance(input.workflowId, event, "report_submitted", fam("Evaluation report submitted", input.summary), ctx.principal, undefined, () =>
        deps.deadlines.satisfy(input.workflowId, EVALUATION_REPORT_CLOCK),
      );
    }),

    handOffToEligibility: protectedProcedure.input(HandOffToEligibilityInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationHandOffPolicy, wf.matterId, ctx.principal);
      return advance(
        input.workflowId,
        { type: "hand_off_to_eligibility", at: new Date().toISOString(), eligibilityWorkflowId: input.eligibilityWorkflowId },
        "handed_off",
        fam("Sent for eligibility determination"),
        ctx.principal,
        { handedOffEligibilityWorkflowId: input.eligibilityWorkflowId },
        // Spawn the eligibility workflow row idempotently, INSIDE the transaction
        // (advance-then-spawn so a spawn failure rolls back the handoff).
        (matterId) => {
          const existing = deps.workflows.getWorkflow(input.eligibilityWorkflowId);
          if (existing === undefined) {
            deps.workflows.createWorkflow({
              id: input.eligibilityWorkflowId,
              matterId,
              type: ELIGIBILITY_WORKFLOW_TYPE,
              machineId: ELIGIBILITY_MACHINE_ID,
              state: "pending",
              metadata: { evaluationWorkflowId: input.workflowId },
            });
          } else if (existing.type !== ELIGIBILITY_WORKFLOW_TYPE || existing.matterId !== matterId) {
            // The caller-supplied id collides with a DIFFERENT workflow (wrong
            // type, or another matter). Don't silently skip + mis-link — throw so
            // the whole handoff rolls back.
            throw new TRPCError({
              code: "CONFLICT",
              message: `eligibilityWorkflowId "${input.eligibilityWorkflowId}" already exists and is not an eligibility for this matter`,
            });
          }
          // else: a matching eligibility row already exists → idempotent no-op.
        },
      );
    }),

    withdraw: protectedProcedure.input(EvaluationIdInput).mutation(({ ctx, input }): EvaluationView => {
      const wf = requireEvaluation(input.workflowId);
      enforce(evaluationWithdrawPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "withdraw", at: new Date().toISOString() }, "withdrawn", fam("Evaluation withdrawn"), ctx.principal, undefined, () =>
        deps.deadlines.satisfy(input.workflowId, EVALUATION_REPORT_CLOCK),
      );
    }),
  });
}

export type EvaluationRouter = ReturnType<typeof createEvaluationRouter>;
