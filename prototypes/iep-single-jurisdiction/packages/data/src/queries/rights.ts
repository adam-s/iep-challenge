import type { ActingPersona, GraphEdge, PersonaKind } from "@iep/domain/rights";
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";
import type { Database } from "../client";
import {
  graphEdges,
  type GraphEdgeRow,
  type NewGraphEdgeRow,
} from "../schema/graph";
import { roleAssignments } from "../schema/role";
import { users } from "../schema/user";

// Postgres caps a single prepared statement at 65535 parameters. graph_edges
// inserts carry ~12 bind values per row, so chunking at 4096 stays well
// under the limit even with future column additions.
const INSERT_BATCH = 4096;

// Materialize a stored row into the GraphEdge type the rights logic
// expects. Timestamps become ISO strings; nullables fall through.
function toDomainEdge(row: GraphEdgeRow): GraphEdge {
  return {
    id: row.id,
    predicate: row.predicate,
    subjectKind: row.subjectKind,
    subjectId: row.subjectId,
    objectKind: row.objectKind,
    objectId: row.objectId,
    derived: row.derived,
    sourceBasis: row.sourceBasis,
    sourceRef: row.sourceRef ?? undefined,
    startAt: row.startAt ? row.startAt.toISOString() : null,
    endAt: row.endAt ? row.endAt.toISOString() : null,
  };
}

export async function insertEdge(
  db: Database,
  edge: NewGraphEdgeRow,
): Promise<GraphEdge> {
  const [row] = await db.insert(graphEdges).values(edge).returning();
  return toDomainEdge(row);
}

export async function insertEdges(
  db: Database,
  edges: NewGraphEdgeRow[],
): Promise<number> {
  if (edges.length === 0) return 0;
  let inserted = 0;
  for (let i = 0; i < edges.length; i += INSERT_BATCH) {
    const chunk = edges.slice(i, i + INSERT_BATCH);
    const rows = await db
      .insert(graphEdges)
      .values(chunk)
      .returning({ id: graphEdges.id });
    inserted += rows.length;
  }
  return inserted;
}

// Load every stored, active edge. The rights logic in @iep/domain/rights
// is pure and operates on a GraphEdge[] world; this returns that world
// clamped to non-derived edges that are active at asOf. Once multi-tenancy
// lands, this function gains a tenant filter — until then it intentionally
// does NOT take a personId, because filtering "edges this persona may
// touch" can't be done at the data layer without leaking visibility logic.
export async function loadActiveEdges(
  db: Database,
  asOf?: Date,
): Promise<GraphEdge[]> {
  const ts = asOf ?? new Date();
  const rows = await db
    .select()
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.derived, false),
        or(isNull(graphEdges.startAt), lte(graphEdges.startAt, ts)),
        or(isNull(graphEdges.endAt), gte(graphEdges.endAt, ts)),
      ),
    );
  return rows.map(toDomainEdge);
}

// Resolve a person id into every active role they hold at asOf. Returned
// in stable DB order; callers decide how to consume multiple roles (a
// human-facing surface may want all of them; a deny-default capability
// gate may want the single most-restrictive — see selectPrincipalRole).
export async function loadActiveRoles(
  db: Database,
  personId: string,
  asOf?: Date,
): Promise<
  Array<{
    role: PersonaKind;
    scopeKind: string;
    scopeId: string | null;
    startAt: Date | null;
    endAt: Date | null;
  }>
> {
  const ts = asOf ?? new Date();
  const rows = await db
    .select({
      role: roleAssignments.role,
      scopeKind: roleAssignments.scopeKind,
      scopeId: roleAssignments.scopeId,
      startAt: roleAssignments.startAt,
      endAt: roleAssignments.endAt,
    })
    .from(roleAssignments)
    .where(eq(roleAssignments.personId, personId));
  return rows.filter((r) => {
    if (r.startAt && r.startAt > ts) return false;
    if (r.endAt && r.endAt < ts) return false;
    return true;
  });
}

// Pick one PersonaKind from a list using a priority ladder. Administrators
// win over everyone (broadest capability), then auditors (read-only but
// global), then case_manager / specialist / teacher / guardian in
// decreasing scope. Exposed separately so callers can opt out of the
// hard-coded order and pick a different policy.
const PERSONA_PRIORITY: PersonaKind[] = [
  "administrator",
  "auditor",
  "case_manager",
  "specialist",
  "teacher",
  "guardian",
];

export function selectPrincipalRole(roles: PersonaKind[]): PersonaKind | null {
  if (roles.length === 0) return null;
  const sorted = [...roles].sort(
    (a, b) =>
      PERSONA_PRIORITY.indexOf(a) - PERSONA_PRIORITY.indexOf(b),
  );
  return sorted[0];
}

// Materialize an ActingPersona from a person row and their active role
// assignments. Returns null when no active role exists. If multiple
// active roles exist, the principal is chosen via selectPrincipalRole;
// callers who want to surface "all hats this person wears" should use
// loadActiveRoles directly and skip this helper.
export async function loadActingPersona(
  db: Database,
  personId: string,
  asOf?: Date,
): Promise<ActingPersona | null> {
  const roles = await loadActiveRoles(db, personId, asOf);
  if (roles.length === 0) return null;
  const kind = selectPrincipalRole(roles.map((r) => r.role));
  if (!kind) return null;

  const [user] = await db
    .select({ givenName: users.givenName, familyName: users.familyName })
    .from(users)
    .where(eq(users.id, personId));
  if (!user) return null;

  return {
    personId,
    displayName: `${user.givenName} ${user.familyName}`.trim(),
    kind,
  };
}

// End-date any currently-active `RESPONSIBLE_FOR(person → goal)` edge
// by setting end_at = now. Used when a goal's owner changes (the
// graph-edge half of the column update): the capability check in
// canPerform's measurement.create reads from the graph, so leaving
// the old edge active would let the prior owner continue to act on
// the goal forever.
export async function endResponsibleForGoalEdge(
  db: Database,
  ownerId: string,
  goalId: string,
  endAt: Date = new Date(),
): Promise<number> {
  const rows = await db
    .update(graphEdges)
    .set({ endAt })
    .where(
      and(
        eq(graphEdges.predicate, "RESPONSIBLE_FOR"),
        eq(graphEdges.subjectId, ownerId),
        eq(graphEdges.objectId, goalId),
        isNull(graphEdges.endAt),
      ),
    )
    .returning({ id: graphEdges.id });
  return rows.length;
}
