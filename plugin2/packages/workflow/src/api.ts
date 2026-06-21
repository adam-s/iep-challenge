// WorkflowApi — substrate-level CRUD on the workflows table.
//
// One matter → many workflows (annual review + reevaluation can be
// active concurrently; an amendment workflow can open alongside).
// Each workflow's `state` column mirrors its xstate machine
// snapshot value — kept in sync by the per-flow plugin's advance
// handler. SQL queries against the column do not need snapshot
// decoding for compliance/reporting use.

import { and, eq, inArray } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { workflows } from "./schema.js";
import type {
  CreateWorkflowInput,
  ParticipantRecord,
  RequiredRole,
  UpdateWorkflowInput,
  Workflow,
  WorkflowType,
} from "./types.js";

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
    ...(row.recessStartedAt !== null
      ? { recessStartedAt: row.recessStartedAt }
      : {}),
    ...(row.recessEndsAt !== null ? { recessEndsAt: row.recessEndsAt } : {}),
    ...(row.finalizedAt !== null ? { finalizedAt: row.finalizedAt } : {}),
    metadata: row.metadata,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class WorkflowApi {
  readonly #db: BetterSQLite3Database;

  constructor(db: BetterSQLite3Database) {
    this.#db = db;
  }

  createWorkflow(input: CreateWorkflowInput): Workflow {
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
    this.#db.insert(workflows).values(row).run();
    return rowToWorkflow(row);
  }

  getWorkflow(id: string): Workflow | undefined {
    const row = this.#db
      .select()
      .from(workflows)
      .where(eq(workflows.id, id))
      .get();
    return row === undefined ? undefined : rowToWorkflow(row);
  }

  listWorkflowsForMatter(matterId: string): readonly Workflow[] {
    const rows = this.#db
      .select()
      .from(workflows)
      .where(eq(workflows.matterId, matterId))
      .all();
    return rows.map(rowToWorkflow);
  }

  // Batch variant — ONE query for a set of matters, grouped by
  // matterId. Cross-caseload surfaces (matter list, deadlines) use
  // this instead of calling listWorkflowsForMatter per matter (an
  // O(matters) N+1). Every requested matterId gets an entry. Callers
  // pass a visible/caseload set, well within SQLite's bound-variable
  // limit; this is not chunked.
  listWorkflowsForMatters(
    matterIds: readonly string[],
  ): ReadonlyMap<string, readonly Workflow[]> {
    const out = new Map<string, Workflow[]>();
    for (const id of matterIds) out.set(id, []);
    if (matterIds.length === 0) return out;
    const rows = this.#db
      .select()
      .from(workflows)
      .where(inArray(workflows.matterId, [...matterIds]))
      .all();
    for (const row of rows) {
      const wf = rowToWorkflow(row);
      out.get(wf.matterId)?.push(wf);
    }
    return out;
  }

  listWorkflowsByTypeAndState(
    type: WorkflowType,
    state: string,
  ): readonly Workflow[] {
    const rows = this.#db
      .select()
      .from(workflows)
      .where(and(eq(workflows.type, type), eq(workflows.state, state)))
      .all();
    return rows.map(rowToWorkflow);
  }

  listAllWorkflows(): readonly Workflow[] {
    const rows = this.#db.select().from(workflows).all();
    return rows.map(rowToWorkflow);
  }

  updateWorkflow(id: string, patch: UpdateWorkflowInput): Workflow | undefined {
    const existing = this.getWorkflow(id);
    if (existing === undefined) return undefined;
    const now = nowIso();
    const set: Record<string, unknown> = { updatedAt: now };
    if (patch.state !== undefined) set["state"] = patch.state;
    if (patch.participants !== undefined) {
      set["participants"] = patch.participants;
    }
    if (patch.scheduledAt !== undefined) set["scheduledAt"] = patch.scheduledAt;
    if (patch.heldAt !== undefined) set["heldAt"] = patch.heldAt;
    if (patch.noticeSentAt !== undefined) {
      set["noticeSentAt"] = patch.noticeSentAt;
    }
    if (patch.recessStartedAt !== undefined) {
      set["recessStartedAt"] = patch.recessStartedAt;
    }
    if (patch.recessEndsAt !== undefined) {
      set["recessEndsAt"] = patch.recessEndsAt;
    }
    if (patch.finalizedAt !== undefined) {
      set["finalizedAt"] = patch.finalizedAt;
    }
    if (patch.metadata !== undefined) set["metadata"] = patch.metadata;
    this.#db.update(workflows).set(set).where(eq(workflows.id, id)).run();
    return this.getWorkflow(id);
  }

  countWorkflows(): number {
    return this.#db.select().from(workflows).all().length;
  }
}
