/**
 * The manifestation tRPC router (FLOW). trigger creates the workflow; schedule,
 * convene, the determine mutations, and withdraw advance it. The §300.530(e)(1)
 * two-prong rule is enforced at the determine-is boundary (a clear BAD_REQUEST),
 * with the machine guard as a backstop. Same atomic advance() as the other FLOWs.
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
  DetermineIsInput,
  DetermineNotInput,
  isManifestationProngsSatisfied,
  MANIFESTATION_MACHINE_ID,
  MANIFESTATION_WORKFLOW_TYPE,
  ManifestationIdInput,
  manifestationConvenePolicy,
  manifestationDetermineIsPolicy,
  manifestationDetermineNotPolicy,
  manifestationScheduleMeetingPolicy,
  manifestationTriggerPolicy,
  manifestationWithdrawPolicy,
  ScheduleMeetingInput,
  TriggerManifestationInput,
  type DisciplineKind,
  type ManifestationState,
  type ManifestationView,
} from "@keystone/plugin-manifestation-common";
import type { TimelineEnvelope } from "@keystone/plugin-messages-core-common";
import type { ManifestationEvent } from "./manifestationFlow.js";
import { manifestationFlowMachine } from "./manifestationFlow.js";

/** A STAFF-ONLY milestone sentence — §300.530(e) discipline records do not render on family timelines (fail-closed). */
const staffOnly = (title: string, detail?: string): TimelineEnvelope => ({
  visibility: "staff",
  title,
  ...(detail !== undefined ? { detail } : {}),
});

export interface ManifestationRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly workflows: WorkflowService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly onChanged?: () => void;
}

export function createManifestationRouter(deps: ManifestationRouterDeps) {
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireManifestation = (workflowId: string) => {
    const wf = deps.workflows.getWorkflow(workflowId);
    if (wf === undefined || wf.type !== MANIFESTATION_WORKFLOW_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `manifestation "${workflowId}" not found` });
    }
    return wf;
  };

  const view = (workflowId: string): ManifestationView => {
    const wf = requireManifestation(workflowId);
    const meta = wf.metadata;
    const str = (k: string) => (typeof meta[k] === "string" ? (meta[k] as string) : undefined);
    const bool = (k: string) => (typeof meta[k] === "boolean" ? (meta[k] as boolean) : undefined);
    return {
      id: wf.id,
      matterId: wf.matterId,
      state: wf.state as ManifestationState,
      disciplineKind: str("disciplineKind") as DisciplineKind,
      summary: str("summary") ?? "",
      relatednessIsManifestation: bool("relatednessIsManifestation"),
      implementationFailureCausedIt: bool("implementationFailureCausedIt"),
    };
  };

  const advance = (
    workflowId: string,
    event: ManifestationEvent,
    action: string,
    timeline: TimelineEnvelope,
    principal: Principal,
    metaPatch?: Readonly<Record<string, unknown>>,
  ): ManifestationView => {
    const result = deps.db.transaction((): ManifestationView => {
      const wf = requireManifestation(workflowId);
      const advanced = deps.flowStore.send(manifestationFlowMachine, workflowId, event);
      if (!advanced.changed) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `cannot ${event.type} a manifestation in state "${wf.state}"`,
        });
      }
      const metadata = metaPatch !== undefined ? { ...wf.metadata, ...metaPatch } : wf.metadata;
      deps.workflows.updateWorkflow(workflowId, { state: advanced.state, metadata });
      deps.auditor.emit({ channel: "manifestation", action, principalId: principal.id, targetId: workflowId, payload: { timeline } });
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
    getManifestation: protectedProcedure.input(ManifestationIdInput).query(({ ctx, input }): ManifestationView => {
      const wf = requireManifestation(input.workflowId);
      const decision = deps.accessControl.canPerform(
        matterReadPolicy,
        { matterId: wf.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.workflowId);
    }),

    trigger: protectedProcedure.input(TriggerManifestationInput).mutation(({ ctx, input }): ManifestationView => {
      enforce(manifestationTriggerPolicy, input.matterId, ctx.principal);
      const id = randomUUID();
      return deps.db.transaction((): ManifestationView => {
        deps.workflows.createWorkflow({
          id,
          matterId: input.matterId,
          type: MANIFESTATION_WORKFLOW_TYPE,
          machineId: MANIFESTATION_MACHINE_ID,
          state: "triggered",
          metadata: { disciplineKind: input.disciplineKind, incidentDate: input.incidentDate, summary: input.summary },
        });
        deps.auditor.emit({ channel: "manifestation", action: "triggered", principalId: ctx.principal.id, targetId: id, payload: { timeline: staffOnly("Manifestation review opened") } });
        return view(id);
      });
    }),

    scheduleMeeting: protectedProcedure.input(ScheduleMeetingInput).mutation(({ ctx, input }): ManifestationView => {
      const wf = requireManifestation(input.workflowId);
      enforce(manifestationScheduleMeetingPolicy, wf.matterId, ctx.principal);
      return advance(
        input.workflowId,
        { type: "schedule_meeting", at: new Date().toISOString(), scheduledFor: input.scheduledFor },
        "scheduled",
        staffOnly("Review meeting scheduled"),
        ctx.principal,
        { scheduledFor: input.scheduledFor },
      );
    }),

    convene: protectedProcedure.input(ManifestationIdInput).mutation(({ ctx, input }): ManifestationView => {
      const wf = requireManifestation(input.workflowId);
      enforce(manifestationConvenePolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "convene", at: new Date().toISOString() }, "convened", staffOnly("Review meeting convened"), ctx.principal);
    }),

    determineIsManifestation: protectedProcedure.input(DetermineIsInput).mutation(({ ctx, input }): ManifestationView => {
      const wf = requireManifestation(input.workflowId);
      enforce(manifestationDetermineIsPolicy, wf.matterId, ctx.principal);
      // §300.530(e)(1) floor: an "is" determination needs at least one prong true.
      if (!isManifestationProngsSatisfied(input.relatednessIsManifestation, input.implementationFailureCausedIt)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "an 'is a manifestation' determination requires at least one §300.530(e)(1) prong to be true",
        });
      }
      return advance(
        input.workflowId,
        {
          type: "determine_is_manifestation",
          at: new Date().toISOString(),
          relatednessIsManifestation: input.relatednessIsManifestation,
          implementationFailureCausedIt: input.implementationFailureCausedIt,
          relatednessBasis: input.relatednessBasis,
          implementationBasis: input.implementationBasis,
        },
        "determined_is_manifestation",
        staffOnly("Behavior determined a manifestation of disability"),
        ctx.principal,
        {
          relatednessIsManifestation: input.relatednessIsManifestation,
          implementationFailureCausedIt: input.implementationFailureCausedIt,
        },
      );
    }),

    determineNotManifestation: protectedProcedure
      .input(DetermineNotInput)
      .mutation(({ ctx, input }): ManifestationView => {
        const wf = requireManifestation(input.workflowId);
        enforce(manifestationDetermineNotPolicy, wf.matterId, ctx.principal);
        return advance(
          input.workflowId,
          {
            type: "determine_not_manifestation",
            at: new Date().toISOString(),
            relatednessBasis: input.relatednessBasis,
            implementationBasis: input.implementationBasis,
          },
          "determined_not_manifestation",
          staffOnly("Behavior determined not a manifestation"),
          ctx.principal,
          { relatednessIsManifestation: false, implementationFailureCausedIt: false },
        );
      }),

    withdraw: protectedProcedure.input(ManifestationIdInput).mutation(({ ctx, input }): ManifestationView => {
      const wf = requireManifestation(input.workflowId);
      enforce(manifestationWithdrawPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "withdraw", at: new Date().toISOString() }, "withdrawn", staffOnly("Manifestation review withdrawn"), ctx.principal);
    }),
  });
}

export type ManifestationRouter = ReturnType<typeof createManifestationRouter>;
