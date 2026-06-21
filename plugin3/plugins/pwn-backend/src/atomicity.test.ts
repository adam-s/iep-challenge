/**
 * The machine/projection ATOMICITY invariant — the plugin2 desync bug class the
 * plan calls out. The router advances the FlowStore (which persists a snapshot)
 * and mirrors to doc.state + workflow.state inside ONE better-sqlite3
 * transaction over the shared connection. These tests prove:
 *   (1) a successful send mirrors machine + doc + workflow all to "sent", and
 *   (2) if a step AFTER the machine advance throws, the snapshot rolls back WITH
 *       the projections — so the machine can never be ahead of doc/workflow.
 * Without (2), a failed mirror would leave the machine "sent" but the document
 * "drafted" — a silent desync. Built with a direct router + an injectable
 * throwing auditor (bootTestBackend can't force a mid-transaction failure).
 */
import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import {
  evaluate,
  type AccessControlService,
  type AuditEvent,
  type AuditorService,
} from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import { createWorkflowService, ensureWorkflowTables, type WorkflowService } from "@keystone/plugin-workflow-backend";
import { createDocumentService, ensureDocumentTables, type DocumentService } from "@keystone/plugin-document-backend";
import { createDirectoryService, ensureDirectoryTables } from "@keystone/plugin-directory-backend";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { PWN_BODY_KEYS } from "@keystone/plugin-pwn-common";
import { createPwnRouter } from "./router.js";
import { pwnFlowMachine } from "./pwnFlow.js";

const M = "m-9";
const staff = { id: "casey", kind: "case_manager" };
const fullBody = Object.fromEntries(PWN_BODY_KEYS.map((k) => [k, `v-${k}`])) as Record<string, string>;

function setup(failOnAction?: string) {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite);
  ensureWorkflowTables(db);
  ensureDocumentTables(db);
  ensureDirectoryTables(db);
  const documents: DocumentService = createDocumentService(db);
  const workflows: WorkflowService = createWorkflowService(db);
  const directory = createDirectoryService(db);
  directory.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  const accessControl: AccessControlService = {
    canPerform: (p, t, principal, edges) =>
      evaluate(p, { principal, target: t, ...(edges !== undefined ? { edges } : {}) }),
  };
  const auditor: AuditorService = {
    emit: (e: AuditEvent) => {
      if (failOnAction !== undefined && e.action === failOnAction) throw new Error("audit boom");
    },
    recent: () => [],
    byTargets: () => [],
  };
  const flowStore = new FlowStore(db);
  const router = createPwnRouter({ db, flowStore, documents, workflows, directory, accessControl, auditor });
  const caller = router.createCaller({ principal: staff });
  return { documents, workflows, flowStore, caller };
}

describe("PWN advance atomicity (machine ↔ doc ↔ workflow)", () => {
  it("a successful send mirrors machine + doc.state + workflow.state all to 'sent'", async () => {
    const { documents, workflows, flowStore, caller } = setup();
    const { id } = await caller.create({ matterId: M, title: "PWN" });
    await caller.updateBody({ pwnId: id, ...fullBody });
    await caller.send({ pwnId: id });

    expect(documents.getDocument(id)?.state).toBe("sent"); // the FERPA-visible projection
    expect(workflows.getWorkflow(id)?.state).toBe("sent"); // the workflow projection (else unguarded)
    expect(flowStore.state(pwnFlowMachine, id)).toBe("sent"); // the authoritative machine snapshot
  });

  it("rolls back the machine snapshot WITH the projections when a post-advance step throws", async () => {
    // Auditor throws during send → the whole transaction (incl. the machine
    // snapshot write) must roll back. Machine must NOT be 'sent' while doc/wf are 'drafted'.
    const { documents, workflows, flowStore, caller } = setup("sent");
    const { id } = await caller.create({ matterId: M, title: "PWN" });
    await caller.updateBody({ pwnId: id, ...fullBody });

    await expect(caller.send({ pwnId: id })).rejects.toThrow(/audit boom/);

    expect(documents.getDocument(id)?.state).toBe("drafted"); // not advanced
    expect(workflows.getWorkflow(id)?.state).toBe("drafted"); // not advanced
    expect(flowStore.state(pwnFlowMachine, id)).toBe("drafted"); // snapshot rolled back — NO desync
  });
});
