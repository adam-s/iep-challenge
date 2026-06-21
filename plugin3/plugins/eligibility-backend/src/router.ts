/**
 * The eligibility tRPC router (FLOW). open creates the workflow; convene +
 * determine* + withdraw advance it. determine* mirror the result (category/basis)
 * onto the workflow metadata. Same chain + atomic advance() as consent/PWN.
 */
import { randomUUID } from "node:crypto";
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DrizzleClient,
  type Policy,
  type Principal,
} from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import type { WorkflowService } from "@keystone/plugin-workflow-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { matterReadPolicy } from "@keystone/plugin-matter-common";
import {
  DetermineEligibleInput,
  DetermineNotEligibleInput,
  ELIGIBILITY_MACHINE_ID,
  ELIGIBILITY_WORKFLOW_TYPE,
  EligibilityIdInput,
  eligibilityConvenePolicy,
  eligibilityDetermineEligiblePolicy,
  eligibilityDetermineNotEligiblePolicy,
  eligibilityOpenPolicy,
  eligibilityWithdrawPolicy,
  OpenEligibilityInput,
  type DisabilityCategory,
  type EligibilityState,
  type EligibilityView,
} from "@keystone/plugin-eligibility-common";
import type { TimelineEnvelope } from "@keystone/plugin-messages-core-common";
import type { EligibilityEvent } from "./eligibilityFlow.js";
import { eligibilityFlowMachine } from "./eligibilityFlow.js";

/** A family-visible milestone sentence for the Change timeline. */
const fam = (title: string, detail?: string): TimelineEnvelope => ({
  visibility: "family",
  title,
  ...(detail !== undefined ? { detail } : {}),
});

export interface EligibilityRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly workflows: WorkflowService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly onChanged?: () => void;
}

export function createEligibilityRouter(deps: EligibilityRouterDeps) {
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireEligibility = (workflowId: string) => {
    const wf = deps.workflows.getWorkflow(workflowId);
    if (wf === undefined || wf.type !== ELIGIBILITY_WORKFLOW_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `eligibility "${workflowId}" not found` });
    }
    return wf;
  };

  const view = (workflowId: string): EligibilityView => {
    const wf = requireEligibility(workflowId);
    const meta = wf.metadata;
    const str = (k: string) => (typeof meta[k] === "string" ? (meta[k] as string) : undefined);
    return {
      id: wf.id,
      matterId: wf.matterId,
      state: wf.state as EligibilityState,
      evaluationWorkflowId: str("evaluationWorkflowId"),
      category: str("category") as DisabilityCategory | undefined,
      basis: str("basis"),
    };
  };

  const advance = (
    workflowId: string,
    event: EligibilityEvent,
    action: string,
    timeline: TimelineEnvelope,
    principal: Principal,
    metaPatch?: Readonly<Record<string, unknown>>,
  ): EligibilityView => {
    const result = deps.db.transaction((): EligibilityView => {
      const wf = requireEligibility(workflowId);
      const advanced = deps.flowStore.send(eligibilityFlowMachine, workflowId, event);
      if (!advanced.changed) {
        throw new TRPCError({ code: "CONFLICT", message: `cannot ${event.type} an eligibility in state "${wf.state}"` });
      }
      const metadata = metaPatch !== undefined ? { ...wf.metadata, ...metaPatch } : wf.metadata;
      deps.workflows.updateWorkflow(workflowId, { state: advanced.state, metadata });
      deps.auditor.emit({ channel: "eligibility", action, principalId: principal.id, targetId: workflowId, payload: { timeline } });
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
    getEligibility: protectedProcedure.input(EligibilityIdInput).query(({ ctx, input }): EligibilityView => {
      const wf = requireEligibility(input.workflowId);
      const decision = deps.accessControl.canPerform(
        matterReadPolicy,
        { matterId: wf.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.workflowId);
    }),

    open: protectedProcedure.input(OpenEligibilityInput).mutation(({ ctx, input }): EligibilityView => {
      enforce(eligibilityOpenPolicy, input.matterId, ctx.principal);
      const id = randomUUID();
      return deps.db.transaction((): EligibilityView => {
        deps.workflows.createWorkflow({
          id,
          matterId: input.matterId,
          type: ELIGIBILITY_WORKFLOW_TYPE,
          machineId: ELIGIBILITY_MACHINE_ID,
          state: "pending",
          metadata: input.evaluationWorkflowId !== undefined ? { evaluationWorkflowId: input.evaluationWorkflowId } : {},
        });
        deps.auditor.emit({ channel: "eligibility", action: "opened", principalId: ctx.principal.id, targetId: id, payload: { timeline: fam("Eligibility determination opened") } });
        return view(id);
      });
    }),

    convene: protectedProcedure.input(EligibilityIdInput).mutation(({ ctx, input }): EligibilityView => {
      const wf = requireEligibility(input.workflowId);
      enforce(eligibilityConvenePolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "convene", at: new Date().toISOString() }, "convened", fam("Eligibility meeting convened"), ctx.principal);
    }),

    determineEligible: protectedProcedure.input(DetermineEligibleInput).mutation(({ ctx, input }): EligibilityView => {
      const wf = requireEligibility(input.workflowId);
      enforce(eligibilityDetermineEligiblePolicy, wf.matterId, ctx.principal);
      return advance(
        input.workflowId,
        { type: "determine_eligible", at: new Date().toISOString(), category: input.category, basis: input.basis },
        "determined_eligible",
        fam("Determined eligible", input.category),
        ctx.principal,
        { category: input.category, basis: input.basis },
      );
    }),

    determineNotEligible: protectedProcedure
      .input(DetermineNotEligibleInput)
      .mutation(({ ctx, input }): EligibilityView => {
        const wf = requireEligibility(input.workflowId);
        enforce(eligibilityDetermineNotEligiblePolicy, wf.matterId, ctx.principal);
        return advance(
          input.workflowId,
          { type: "determine_not_eligible", at: new Date().toISOString(), basis: input.basis },
          "determined_not_eligible",
          fam("Determined not eligible"),
          ctx.principal,
          { basis: input.basis },
        );
      }),

    withdraw: protectedProcedure.input(EligibilityIdInput).mutation(({ ctx, input }): EligibilityView => {
      const wf = requireEligibility(input.workflowId);
      enforce(eligibilityWithdrawPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "withdraw", at: new Date().toISOString() }, "withdrawn", fam("Eligibility determination withdrawn"), ctx.principal);
    }),
  });
}

export type EligibilityRouter = ReturnType<typeof createEligibilityRouter>;
