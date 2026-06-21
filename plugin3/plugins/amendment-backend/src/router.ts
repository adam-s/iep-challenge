/**
 * The amendment tRPC router (FLOW). file creates the workflow; respond/consent/
 * route_to_meeting/withdraw advance it. consent + route mirror their note / ARD
 * id to metadata. Same chain + atomic advance() as the other FLOWs.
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
  AMENDMENT_MACHINE_ID,
  AMENDMENT_WORKFLOW_TYPE,
  AmendmentIdInput,
  amendmentConsentPolicy,
  amendmentFilePolicy,
  amendmentRespondPolicy,
  amendmentRouteToMeetingPolicy,
  amendmentWithdrawPolicy,
  ConsentAmendmentInput,
  FileAmendmentInput,
  RouteToMeetingInput,
  type AmendmentInitiator,
  type AmendmentState,
  type AmendmentView,
} from "@keystone/plugin-amendment-common";
import type { TimelineEnvelope } from "@keystone/plugin-messages-core-common";
import type { AmendmentEvent } from "./amendmentFlow.js";
import { amendmentFlowMachine } from "./amendmentFlow.js";

/** A family-visible milestone sentence for the Change timeline. */
const fam = (title: string, detail?: string): TimelineEnvelope => ({
  visibility: "family",
  title,
  ...(detail !== undefined ? { detail } : {}),
});

export interface AmendmentRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly workflows: WorkflowService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly onChanged?: () => void;
}

export function createAmendmentRouter(deps: AmendmentRouterDeps) {
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireAmendment = (workflowId: string) => {
    const wf = deps.workflows.getWorkflow(workflowId);
    if (wf === undefined || wf.type !== AMENDMENT_WORKFLOW_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `amendment "${workflowId}" not found` });
    }
    return wf;
  };

  const view = (workflowId: string): AmendmentView => {
    const wf = requireAmendment(workflowId);
    const meta = wf.metadata;
    const str = (k: string) => (typeof meta[k] === "string" ? (meta[k] as string) : undefined);
    return {
      id: wf.id,
      matterId: wf.matterId,
      state: wf.state as AmendmentState,
      initiator: str("initiator") as AmendmentInitiator,
      summary: str("summary") ?? "",
      routedToArdWorkflowId: str("routedToArdWorkflowId"),
      responseNote: str("responseNote"),
    };
  };

  const advance = (
    workflowId: string,
    event: AmendmentEvent,
    action: string,
    timeline: TimelineEnvelope,
    principal: Principal,
    metaPatch?: Readonly<Record<string, unknown>>,
  ): AmendmentView => {
    const result = deps.db.transaction((): AmendmentView => {
      const wf = requireAmendment(workflowId);
      const advanced = deps.flowStore.send(amendmentFlowMachine, workflowId, event);
      if (!advanced.changed) {
        throw new TRPCError({ code: "CONFLICT", message: `cannot ${event.type} an amendment in state "${wf.state}"` });
      }
      const metadata = metaPatch !== undefined ? { ...wf.metadata, ...metaPatch } : wf.metadata;
      deps.workflows.updateWorkflow(workflowId, { state: advanced.state, metadata });
      deps.auditor.emit({ channel: "amendment", action, principalId: principal.id, targetId: workflowId, payload: { timeline } });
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
    getAmendment: protectedProcedure.input(AmendmentIdInput).query(({ ctx, input }): AmendmentView => {
      const wf = requireAmendment(input.workflowId);
      const decision = deps.accessControl.canPerform(
        matterReadPolicy,
        { matterId: wf.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.workflowId);
    }),

    file: protectedProcedure.input(FileAmendmentInput).mutation(({ ctx, input }): AmendmentView => {
      enforce(amendmentFilePolicy, input.matterId, ctx.principal);
      const id = randomUUID();
      return deps.db.transaction((): AmendmentView => {
        deps.workflows.createWorkflow({
          id,
          matterId: input.matterId,
          type: AMENDMENT_WORKFLOW_TYPE,
          machineId: AMENDMENT_MACHINE_ID,
          state: "requested",
          metadata: { initiator: input.initiator, summary: input.summary },
        });
        deps.auditor.emit({ channel: "amendment", action: "filed", principalId: ctx.principal.id, targetId: id, payload: { timeline: fam("Amendment requested") } });
        return view(id);
      });
    }),

    respond: protectedProcedure.input(AmendmentIdInput).mutation(({ ctx, input }): AmendmentView => {
      const wf = requireAmendment(input.workflowId);
      enforce(amendmentRespondPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "respond", at: new Date().toISOString() }, "responded", fam("Amendment response recorded"), ctx.principal);
    }),

    consent: protectedProcedure.input(ConsentAmendmentInput).mutation(({ ctx, input }): AmendmentView => {
      const wf = requireAmendment(input.workflowId);
      enforce(amendmentConsentPolicy, wf.matterId, ctx.principal);
      const event: AmendmentEvent = { type: "consent", at: new Date().toISOString(), ...(input.note !== undefined ? { note: input.note } : {}) };
      return advance(input.workflowId, event, "applied", fam("Amendment applied", input.note), ctx.principal, input.note !== undefined ? { responseNote: input.note } : undefined);
    }),

    routeToMeeting: protectedProcedure.input(RouteToMeetingInput).mutation(({ ctx, input }): AmendmentView => {
      const wf = requireAmendment(input.workflowId);
      enforce(amendmentRouteToMeetingPolicy, wf.matterId, ctx.principal);
      const event: AmendmentEvent = {
        type: "route_to_meeting",
        at: new Date().toISOString(),
        routedToArdWorkflowId: input.routedToArdWorkflowId,
        ...(input.note !== undefined ? { note: input.note } : {}),
      };
      return advance(input.workflowId, event, "routed_to_meeting", fam("Amendment routed to a meeting"), ctx.principal, {
        routedToArdWorkflowId: input.routedToArdWorkflowId,
        ...(input.note !== undefined ? { responseNote: input.note } : {}),
      });
    }),

    withdraw: protectedProcedure.input(AmendmentIdInput).mutation(({ ctx, input }): AmendmentView => {
      const wf = requireAmendment(input.workflowId);
      enforce(amendmentWithdrawPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "withdraw", at: new Date().toISOString() }, "withdrawn", fam("Amendment withdrawn"), ctx.principal);
    }),
  });
}

export type AmendmentRouter = ReturnType<typeof createAmendmentRouter>;
