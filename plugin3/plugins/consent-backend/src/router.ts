/**
 * The consent tRPC router — the FLOW archetype. request CREATES a consent
 * workflow row (no document); grant/refuse/revoke ADVANCE its machine. Every
 * mutation: identity → policy gate (edge-loaded) → FlowStore advance → workflow
 * state/metadata mirror → audit, in one transaction → realtime after commit.
 * The exported `ConsentRouter` type is what a future frontend client imports.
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
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { matterReadPolicy } from "@keystone/plugin-matter-common";
import {
  ConsentIdInput,
  CONSENT_MACHINE_ID,
  CONSENT_RESPONSE_CLOCK,
  CONSENT_RESPONSE_DAYS,
  CONSENT_TOPIC,
  CONSENT_WORKFLOW_TYPE,
  consentGrantPolicy,
  consentRefusePolicy,
  consentRequestPolicy,
  consentRevokePolicy,
  ListConsentsInput,
  RequestConsentInput,
  type ConsentPurpose,
  type ConsentState,
  type ConsentView,
} from "@keystone/plugin-consent-common";
import type { Workflow } from "@keystone/plugin-workflow-common";
import type { TimelineEnvelope } from "@keystone/plugin-messages-core-common";
import type { ConsentEvent } from "./consentFlow.js";
import { consentFlowMachine } from "./consentFlow.js";

/** A family-visible milestone sentence (every consent step is family-facing). */
const fam = (title: string, detail?: string): TimelineEnvelope => ({
  visibility: "family",
  title,
  ...(detail !== undefined ? { detail } : {}),
});

export interface ConsentRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly workflows: WorkflowService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly deadlines: DeadlinesService;
  readonly onChanged?: () => void;
}

export function createConsentRouter(deps: ConsentRouterDeps) {
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireConsent = (workflowId: string) => {
    const wf = deps.workflows.getWorkflow(workflowId);
    if (wf === undefined || wf.type !== CONSENT_WORKFLOW_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `consent "${workflowId}" not found` });
    }
    return wf;
  };

  const viewOf = (wf: Workflow): ConsentView => {
    const meta = wf.metadata;
    return {
      id: wf.id,
      matterId: wf.matterId,
      state: wf.state as ConsentState,
      purpose: meta["purpose"] as ConsentPurpose,
      summary: typeof meta["summary"] === "string" ? meta["summary"] : "",
      ...(typeof meta["responderPartyId"] === "string" ? { responderPartyId: meta["responderPartyId"] } : {}),
    };
  };
  const view = (workflowId: string): ConsentView => viewOf(requireConsent(workflowId));

  /** Advance the machine + mirror state (and responder) to the workflow row + audit, atomically. */
  const advance = (workflowId: string, event: ConsentEvent, action: string, timeline: TimelineEnvelope, principal: Principal): ConsentView => {
    const result = deps.db.transaction((): ConsentView => {
      const wf = requireConsent(workflowId);
      const advanced = deps.flowStore.send(consentFlowMachine, workflowId, event);
      if (!advanced.changed) {
        throw new TRPCError({ code: "CONFLICT", message: `cannot ${event.type} a consent in state "${wf.state}"` });
      }
      // Mirror the responder onto the row's metadata (grant/refuse set it; revoke preserves it).
      const metadata =
        event.type === "revoke" ? wf.metadata : { ...wf.metadata, responderPartyId: event.partyId };
      deps.workflows.updateWorkflow(workflowId, { state: advanced.state, metadata });
      // Any response stops the §300.300 clock — same transaction as the advance.
      deps.deadlines.satisfy(workflowId, CONSENT_RESPONSE_CLOCK);
      deps.auditor.emit({ channel: "consent", action, principalId: principal.id, targetId: workflowId, payload: { timeline } });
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
    getConsent: protectedProcedure.input(ConsentIdInput).query(({ ctx, input }): ConsentView => {
      const wf = requireConsent(input.workflowId);
      // A read is gated by matter access (matter.read) — the consent state is
      // visible to anyone who may see the matter.
      const decision = deps.accessControl.canPerform(
        matterReadPolicy,
        { matterId: wf.matterId },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.workflowId);
    }),

    listConsents: protectedProcedure.input(ListConsentsInput).query(({ ctx, input }): readonly ConsentView[] => {
      // A read is gated by matter access — visible to anyone who may see the matter.
      const decision = deps.accessControl.canPerform(matterReadPolicy, { matterId: input.matterId }, ctx.principal, deps.directory.edgesForSubject(ctx.principal.id));
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return deps.workflows.listWorkflowsForMatter(input.matterId).filter((w) => w.type === CONSENT_WORKFLOW_TYPE).map(viewOf);
    }),

    request: protectedProcedure.input(RequestConsentInput).mutation(({ ctx, input }): ConsentView => {
      enforce(consentRequestPolicy, input.matterId, ctx.principal);
      const id = randomUUID();
      const result = deps.db.transaction((): ConsentView => {
        deps.workflows.createWorkflow({
          id,
          matterId: input.matterId,
          type: CONSENT_WORKFLOW_TYPE,
          machineId: CONSENT_MACHINE_ID,
          state: "requested",
          metadata: { purpose: input.purpose, summary: input.summary },
        });
        deps.auditor.emit({
          channel: "consent",
          action: "requested",
          principalId: ctx.principal.id,
          targetId: id,
          payload: { summary: input.summary, timeline: fam("Consent requested", input.summary) },
        });
        // Arm the §300.300 response clock with the request, in the same
        // transaction — the lapse sentence is authored NOW (emit-time philosophy:
        // when the clock fires, the sweeper appends exactly this notice).
        deps.deadlines.arm({
          targetId: id,
          clockId: CONSENT_RESPONSE_CLOCK,
          channel: "consent",
          dueAt: new Date(Date.now() + CONSENT_RESPONSE_DAYS * 86_400_000).toISOString(),
          topic: CONSENT_TOPIC,
          notice: fam("Consent request expired", `No response within ${CONSENT_RESPONSE_DAYS} days`),
        });
        return view(id);
      });
      // Publish AFTER commit so the parent's open view refetches and the request
      // appears live (the bug a two-context test caught: request didn't signal).
      try {
        deps.onChanged?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return result;
    }),

    grant: protectedProcedure.input(ConsentIdInput).mutation(({ ctx, input }): ConsentView => {
      const wf = requireConsent(input.workflowId);
      enforce(consentGrantPolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "grant", at: new Date().toISOString(), partyId: ctx.principal.id }, "granted", fam("Consent granted"), ctx.principal);
    }),

    refuse: protectedProcedure.input(ConsentIdInput).mutation(({ ctx, input }): ConsentView => {
      const wf = requireConsent(input.workflowId);
      enforce(consentRefusePolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "refuse", at: new Date().toISOString(), partyId: ctx.principal.id }, "refused", fam("Consent refused"), ctx.principal);
    }),

    revoke: protectedProcedure.input(ConsentIdInput).mutation(({ ctx, input }): ConsentView => {
      const wf = requireConsent(input.workflowId);
      enforce(consentRevokePolicy, wf.matterId, ctx.principal);
      return advance(input.workflowId, { type: "revoke", at: new Date().toISOString(), partyId: ctx.principal.id }, "revoked", fam("Consent revoked"), ctx.principal);
    }),
  });
}

export type ConsentRouter = ReturnType<typeof createConsentRouter>;
