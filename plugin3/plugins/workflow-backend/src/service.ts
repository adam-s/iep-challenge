/**
 * WorkflowService — substrate-level CRUD on the `workflows` table.
 *
 * One matter → many workflows (an annual review + a reevaluation can be live
 * concurrently; an amendment opens alongside). Each row's `state` column mirrors
 * its xstate machine snapshot value — kept in sync by the per-flow plugin's
 * advance handler — so compliance/reporting SQL needs no snapshot decoding.
 *
 * This is the backend-to-backend seam: `workflowServiceRef` (in ./index.ts)
 * hands this implementation to any plugin that injects it. The interface is here
 * (not -common) because it is a backend service contract, not a wire type.
 */
import { and, count, eq, inArray } from "drizzle-orm";
import { sql } from "drizzle-orm";
import type { DrizzleClient } from "@keystone/backend-plugin-api";
import type {
  CreateWorkflowInput,
  ParticipantRecord,
  RequiredRole,
  UpdateWorkflowInput,
  Workflow,
  WorkflowType,
} from "@keystone/plugin-workflow-common";
import { workflows } from "./schema.js";

export interface WorkflowService {
  createWorkflow(input: CreateWorkflowInput): Workflow;
  getWorkflow(id: string): Workflow | undefined;
  listWorkflowsForMatter(matterId: string): readonly Workflow[];
  /** ONE query for a set of matters, grouped by matterId (avoids the per-matter N+1). */
  listWorkflowsForMatters(matterIds: readonly string[]): ReadonlyMap<string, readonly Workflow[]>;
  listWorkflowsByTypeAndState(type: WorkflowType, state: string): readonly Workflow[];
  listAllWorkflows(): readonly Workflow[];
  updateWorkflow(id: string, patch: UpdateWorkflowInput): Workflow | undefined;
  countWorkflows(): number;
}

/**
 * Idempotently create the workflows table + its indexes. Run by the service
 * factory (in ./index.ts) on first injection and by tests before tracking. The
 * column DDL must mirror ./schema.ts exactly.
 */
export function ensureWorkflowTables(db: DrizzleClient): void {
  db.run(
    sql`CREATE TABLE IF NOT EXISTS workflows (
      id TEXT PRIMARY KEY,
      matter_id TEXT NOT NULL,
      type TEXT NOT NULL,
      state TEXT NOT NULL,
      machine_id TEXT NOT NULL,
      required_roles TEXT NOT NULL,
      participants TEXT NOT NULL,
      scheduled_at TEXT,
      held_at TEXT,
      notice_sent_at TEXT,
      recess_started_at TEXT,
      recess_ends_at TEXT,
      finalized_at TEXT,
      metadata TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_workflows_by_matter ON workflows (matter_id)`);
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_workflows_by_matter_type ON workflows (matter_id, type)`);
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_workflows_by_state ON workflows (type, state)`);
}

function nowIso(): string {
  return new Date().toISOString();
}

function rowToWorkflow(row: typeof workflows.$inferSelect): Workflow {
  return {
    id: row.id,
    matterId: row.matterId,
    type: row.type as WorkflowType,
    state: row.state,
    machineId: row.machineId,
    requiredRoles: row.requiredRoles as readonly RequiredRole[],
    participants: row.participants as readonly ParticipantRecord[],
    ...(row.scheduledAt !== null ? { scheduledAt: row.scheduledAt } : {}),
    ...(row.heldAt !== null ? { heldAt: row.heldAt } : {}),
    ...(row.noticeSentAt !== null ? { noticeSentAt: row.noticeSentAt } : {}),
    ...(row.recessStartedAt !== null ? { recessStartedAt: row.recessStartedAt } : {}),
    ...(row.recessEndsAt !== null ? { recessEndsAt: row.recessEndsAt } : {}),
    ...(row.finalizedAt !== null ? { finalizedAt: row.finalizedAt } : {}),
    metadata: row.metadata,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createWorkflowService(db: DrizzleClient): WorkflowService {
  return {
    createWorkflow(input) {
      const now = nowIso();
      const row = {
        id: input.id,
        matterId: input.matterId,
        type: input.type,
        state: input.state,
        machineId: input.machineId,
        requiredRoles: input.requiredRoles ?? [],
        participants: input.participants ?? [],
        scheduledAt: input.scheduledAt ?? null,
        heldAt: null,
        noticeSentAt: null,
        recessStartedAt: null,
        recessEndsAt: null,
        finalizedAt: null,
        metadata: input.metadata ?? {},
        createdAt: now,
        updatedAt: now,
      };
      db.insert(workflows).values(row).run();
      return rowToWorkflow(row);
    },

    getWorkflow(id) {
      const row = db.select().from(workflows).where(eq(workflows.id, id)).get();
      return row === undefined ? undefined : rowToWorkflow(row);
    },

    listWorkflowsForMatter(matterId) {
      return db.select().from(workflows).where(eq(workflows.matterId, matterId)).all().map(rowToWorkflow);
    },

    listWorkflowsForMatters(matterIds) {
      const out = new Map<string, Workflow[]>();
      for (const id of matterIds) out.set(id, []);
      if (matterIds.length === 0) return out;
      const rows = db
        .select()
        .from(workflows)
        .where(inArray(workflows.matterId, [...matterIds]))
        .all();
      for (const row of rows) {
        const wf = rowToWorkflow(row);
        out.get(wf.matterId)?.push(wf);
      }
      return out;
    },

    listWorkflowsByTypeAndState(type, state) {
      return db
        .select()
        .from(workflows)
        .where(and(eq(workflows.type, type), eq(workflows.state, state)))
        .all()
        .map(rowToWorkflow);
    },

    listAllWorkflows() {
      return db.select().from(workflows).all().map(rowToWorkflow);
    },

    updateWorkflow(id, patch) {
      const existing = this.getWorkflow(id);
      if (existing === undefined) return undefined;
      const set: Record<string, unknown> = { updatedAt: nowIso() };
      if (patch.state !== undefined) set["state"] = patch.state;
      if (patch.participants !== undefined) set["participants"] = patch.participants;
      if (patch.scheduledAt !== undefined) set["scheduledAt"] = patch.scheduledAt;
      if (patch.heldAt !== undefined) set["heldAt"] = patch.heldAt;
      if (patch.noticeSentAt !== undefined) set["noticeSentAt"] = patch.noticeSentAt;
      if (patch.recessStartedAt !== undefined) set["recessStartedAt"] = patch.recessStartedAt;
      if (patch.recessEndsAt !== undefined) set["recessEndsAt"] = patch.recessEndsAt;
      if (patch.finalizedAt !== undefined) set["finalizedAt"] = patch.finalizedAt;
      if (patch.metadata !== undefined) set["metadata"] = patch.metadata;
      db.update(workflows).set(set).where(eq(workflows.id, id)).run();
      return this.getWorkflow(id);
    },

    countWorkflows() {
      // COUNT(*) (indexed/scanned in the engine) — not load-all-rows-then-.length,
      // which plugin2 did and which scales O(rows) in memory.
      const row = db.select({ value: count() }).from(workflows).get();
      return row?.value ?? 0;
    },
  };
}

/**
 * Resolve the access-control target for a workflow-scoped action:
 * `{ workflowId, matterId }`. THROWS if the row is missing — an action that
 * advances an existing workflow must have one; a silent `matterId: ""` fallback
 * only turns the miss into a cryptic policy denial. Callers that need extra
 * target keys spread the result.
 */
export function workflowTarget(
  service: WorkflowService,
  workflowId: string,
  action: string,
): { readonly workflowId: string; readonly matterId: string } {
  const wf = service.getWorkflow(workflowId);
  if (wf === undefined) {
    throw new Error(`${action}: workflow "${workflowId}" not found — cannot resolve access-control target`);
  }
  return { workflowId, matterId: wf.matterId };
}
