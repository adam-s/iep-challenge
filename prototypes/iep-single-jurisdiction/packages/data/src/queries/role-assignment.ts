import { and, asc, eq, gte, isNull, lte, or } from "drizzle-orm";
import type { Database } from "../client";
import {
  type NewRoleAssignment,
  type RoleAssignment,
  roleAssignments,
} from "../schema/role";

export type ListRoleAssignmentsOptions = {
  activeOnly?: boolean;
  asOf?: Date;
  personId?: string;
};

// List grants, newest-created first. activeOnly clamps to rows whose
// temporal window includes asOf — matches the filter shape used by
// loadActiveEdges in rights.ts.
export async function listRoleAssignments(
  db: Database,
  opts: ListRoleAssignmentsOptions = {},
): Promise<RoleAssignment[]> {
  const { activeOnly = false, asOf, personId } = opts;
  const ts = asOf ?? new Date();
  const filters = [];
  if (personId) filters.push(eq(roleAssignments.personId, personId));
  if (activeOnly) {
    filters.push(
      or(isNull(roleAssignments.startAt), lte(roleAssignments.startAt, ts))!,
    );
    filters.push(
      or(isNull(roleAssignments.endAt), gte(roleAssignments.endAt, ts))!,
    );
  }
  return db
    .select()
    .from(roleAssignments)
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(asc(roleAssignments.createdAt));
}

export async function getRoleAssignment(
  db: Database,
  id: string,
): Promise<RoleAssignment | undefined> {
  const rows = await db
    .select()
    .from(roleAssignments)
    .where(eq(roleAssignments.id, id));
  return rows[0];
}

export async function createRoleAssignment(
  db: Database,
  input: NewRoleAssignment,
): Promise<RoleAssignment> {
  const [row] = await db.insert(roleAssignments).values(input).returning();
  return row;
}

// "Revoke" by stamping end_at = now (or a supplied moment). The schema
// is append-only — there is no in-place edit.
export async function endRoleAssignment(
  db: Database,
  id: string,
  endAt: Date = new Date(),
): Promise<RoleAssignment | undefined> {
  const [row] = await db
    .update(roleAssignments)
    .set({ endAt })
    .where(eq(roleAssignments.id, id))
    .returning();
  return row;
}
