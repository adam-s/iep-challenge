/**
 * The PWN tRPC router — the template vertical in one place. Every mutation runs
 * the full chain: identity (ctx.principal) → policy gate (isomorphic, edge-loaded
 * from the directory) → [send: the §300.503 completeness floor] → state-machine
 * advance (FlowStore) → document state mirror + workflow projection → audit emit,
 * all in ONE transaction → then a realtime signal after commit.
 *
 * It composes the lifted primitives: documentService (the artifact + body),
 * workflowService (the lifecycle row), directoryService (edges for the policy).
 * The exported `PwnRouter` TYPE is what the frontend client imports (type-only).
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
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { WorkflowService } from "@keystone/plugin-workflow-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { documentReadPolicy } from "@keystone/plugin-document-common";
import {
  CreatePwnInput,
  missingPwnBodyFields,
  PWN_BODY_KEYS,
  PWN_BODY_LABELS,
  PWN_DOC_TYPE,
  PWN_MACHINE_ID,
  PwnIdInput,
  pwnAcknowledgePolicy,
  pwnCreatePolicy,
  pwnObjectPolicy,
  pwnSendPolicy,
  pwnUpdateBodyPolicy,
  pwnVoidPolicy,
  UpdateBodyInput,
  type PwnBodyKey,
  type PwnState,
  type PwnView,
} from "@keystone/plugin-pwn-common";
import type { PwnEvent } from "./pwnFlow.js";
import { pwnFlowMachine } from "./pwnFlow.js";

export interface PwnRouterDeps {
  readonly db: DrizzleClient;
  readonly flowStore: FlowStore;
  readonly documents: DocumentService;
  readonly workflows: WorkflowService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  /** Called AFTER a lifecycle change commits, so the realtime seam can notify subscribers. */
  readonly onChanged?: () => void;
}

export function createPwnRouter(deps: PwnRouterDeps) {
  /** Enforce a policy with the principal's directory edges loaded (or throw 403). */
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) {
      throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
    }
  };

  /** Build the PWN view from the document (state = the mirrored doc.state). */
  const view = (pwnId: string): PwnView => {
    const doc = deps.documents.getDocument(pwnId);
    if (doc === undefined || doc.type !== PWN_DOC_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `pwn "${pwnId}" not found` });
    }
    const body: Partial<Record<PwnBodyKey, string>> = {};
    for (const key of PWN_BODY_KEYS) {
      const v = doc.profile[key];
      if (typeof v === "string") body[key] = v;
    }
    return {
      id: doc.id,
      matterId: doc.matterId,
      title: doc.title,
      state: doc.state as PwnState,
      authorPartyId: doc.authorPartyId,
      body,
      missing: missingPwnBodyFields(doc.profile),
    };
  };

  /** The require-a-PWN-doc helper for the lifecycle mutations. */
  const requireDoc = (pwnId: string) => {
    const doc = deps.documents.getDocument(pwnId);
    if (doc === undefined || doc.type !== PWN_DOC_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `pwn "${pwnId}" not found` });
    }
    return doc;
  };

  /**
   * Advance the machine + mirror to the document + workflow + audit, atomically.
   * Throws CONFLICT if the event doesn't apply in the current state (the machine
   * guard is the lifecycle floor). Returns the fresh view.
   */
  const advance = (pwnId: string, event: PwnEvent, action: string, principal: Principal): PwnView => {
    const result = deps.db.transaction((): PwnView => {
      const advanced = deps.flowStore.send(pwnFlowMachine, pwnId, event);
      if (!advanced.changed) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `cannot ${event.type} a PWN in its current state`,
        });
      }
      deps.documents.updateDocumentState(pwnId, advanced.state, event.at);
      deps.workflows.updateWorkflow(pwnId, { state: advanced.state });
      deps.auditor.emit({ channel: "pwn", action, principalId: principal.id, targetId: pwnId });
      return view(pwnId);
    });
    // Realtime AFTER commit — best-effort (a realtime failure must not fail a
    // committed lifecycle change, which a client would retry → double action).
    try {
      deps.onChanged?.();
    } catch {
      // swallow — committed; realtime is fire-and-forget
    }
    return result;
  };

  return router({
    // Read: gated by the FERPA document.read policy — a parent can't see a PWN
    // until it's been sent (proves the gate live in the vertical).
    getPwn: protectedProcedure.input(PwnIdInput).query(({ ctx, input }): PwnView => {
      const doc = requireDoc(input.pwnId);
      const decision = deps.accessControl.canPerform(
        documentReadPolicy,
        { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) {
        throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      }
      return view(input.pwnId);
    }),

    create: protectedProcedure.input(CreatePwnInput).mutation(({ ctx, input }): PwnView => {
      enforce(pwnCreatePolicy, input.matterId, ctx.principal);
      const id = randomUUID();
      return deps.db.transaction((): PwnView => {
        // The PWN document IS the artifact; the paired workflow shares its id.
        const created = deps.documents.createDocument({
          id,
          matterId: input.matterId,
          type: PWN_DOC_TYPE,
          title: input.title,
          state: "drafted",
          source: "composer",
          authorPartyId: ctx.principal.id,
          profile: {},
        });
        // v1 of the document's content history ("Created").
        deps.documents.addVersion({
          documentId: id,
          snapshot: { title: created.title, profile: created.profile },
          changeSummary: "Created",
          createdByPartyId: ctx.principal.id,
        });
        deps.workflows.createWorkflow({
          id,
          matterId: input.matterId,
          type: "pwn",
          machineId: PWN_MACHINE_ID,
          state: "drafted",
        });
        deps.auditor.emit({ channel: "pwn", action: "created", principalId: ctx.principal.id, targetId: id });
        return view(id);
      });
    }),

    updateBody: protectedProcedure.input(UpdateBodyInput).mutation(({ ctx, input }): PwnView => {
      const doc = requireDoc(input.pwnId);
      enforce(pwnUpdateBodyPolicy, doc.matterId, ctx.principal);
      // Only drafted PWNs are editable — a sent notice is locked (void + recreate to amend).
      if (doc.state !== "drafted") {
        throw new TRPCError({
          code: "CONFLICT",
          message: `pwn "${input.pwnId}" is "${doc.state}"; only drafted PWNs are editable`,
        });
      }
      return deps.db.transaction((): PwnView => {
        // Spread-then-overlay re-validates the WHOLE profile (strict model): an
        // out-of-schema key already on the row makes every update throw until
        // the data is regenerated — acceptable under the prototyping contract
        // (dev .data is disposable), and exactly the loud failure we want.
        const next: Record<string, unknown> = { ...doc.profile };
        for (const key of PWN_BODY_KEYS) {
          const v = input[key];
          if (typeof v === "string") next[key] = v;
        }
        deps.documents.updateDocumentProfile(input.pwnId, next);
        // Record the edited content as a new version ("commit" on the body).
        deps.documents.addVersion({
          documentId: input.pwnId,
          snapshot: { title: doc.title, profile: next },
          changeSummary: "Updated",
          createdByPartyId: ctx.principal.id,
        });
        deps.auditor.emit({ channel: "pwn", action: "updated", principalId: ctx.principal.id, targetId: input.pwnId });
        return view(input.pwnId);
      });
    }),

    send: protectedProcedure.input(PwnIdInput).mutation(({ ctx, input }): PwnView => {
      const doc = requireDoc(input.pwnId);
      enforce(pwnSendPolicy, doc.matterId, ctx.principal);
      // §300.503(b) completeness floor — enforced at the SEND boundary so a
      // crafted request or stale page can't deliver a blank notice that starts
      // the parent's response clock without telling them what/why.
      const missing = missingPwnBodyFields(doc.profile);
      if (missing.length > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `cannot send — missing required §300.503 content: ${missing.map((k) => PWN_BODY_LABELS[k]).join(", ")}`,
        });
      }
      return advance(input.pwnId, { type: "send", at: new Date().toISOString() }, "sent", ctx.principal);
    }),

    acknowledge: protectedProcedure.input(PwnIdInput).mutation(({ ctx, input }): PwnView => {
      const doc = requireDoc(input.pwnId);
      enforce(pwnAcknowledgePolicy, doc.matterId, ctx.principal);
      return advance(input.pwnId, { type: "acknowledge", at: new Date().toISOString() }, "acknowledged", ctx.principal);
    }),

    object: protectedProcedure.input(PwnIdInput).mutation(({ ctx, input }): PwnView => {
      const doc = requireDoc(input.pwnId);
      enforce(pwnObjectPolicy, doc.matterId, ctx.principal);
      // NOTE: plugin2 also raised an iep.amendment_requested on the matter's
      // active IEP here. Deferred until iep is lifted (no IEP doc-type yet).
      return advance(input.pwnId, { type: "object", at: new Date().toISOString() }, "objected", ctx.principal);
    }),

    void: protectedProcedure.input(PwnIdInput).mutation(({ ctx, input }): PwnView => {
      const doc = requireDoc(input.pwnId);
      enforce(pwnVoidPolicy, doc.matterId, ctx.principal);
      return advance(input.pwnId, { type: "void", at: new Date().toISOString() }, "voided", ctx.principal);
    }),
  });
}

export type PwnRouter = ReturnType<typeof createPwnRouter>;
