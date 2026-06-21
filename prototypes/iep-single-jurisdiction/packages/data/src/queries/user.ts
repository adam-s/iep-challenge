import type { PersonaKind } from "@iep/domain/rights";
import { and, asc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import type { Database } from "../client";
import { roleAssignments } from "../schema/role";
import { type User, users } from "../schema/user";
import { selectPrincipalRole } from "./rights";

export async function listUsers(db: Database): Promise<User[]> {
  return db
    .select()
    .from(users)
    .orderBy(asc(users.familyName), asc(users.givenName));
}

export async function listUsersById(
  db: Database,
  ids: string[],
): Promise<User[]> {
  if (ids.length === 0) return [];
  return db.select().from(users).where(inArray(users.id, ids));
}

export type PersonaOption = {
  personId: string;
  displayName: string;
  kind: PersonaKind;
  email: string;
};

// One row per user who holds any active role at asOf. Each user's
// surfaced persona is their principal role (highest priority — see
// selectPrincipalRole). Used to populate the persona-picker dropdown.
export async function listPersonasWithActiveRoles(
  db: Database,
  asOf?: Date,
): Promise<PersonaOption[]> {
  const ts = asOf ?? new Date();
  const rows = await db
    .select({
      personId: users.id,
      givenName: users.givenName,
      familyName: users.familyName,
      email: users.email,
      role: roleAssignments.role,
    })
    .from(users)
    .innerJoin(roleAssignments, eq(roleAssignments.personId, users.id))
    .where(
      and(
        or(isNull(roleAssignments.startAt), lte(roleAssignments.startAt, ts)),
        or(isNull(roleAssignments.endAt), gte(roleAssignments.endAt, ts)),
      ),
    )
    .orderBy(asc(users.familyName), asc(users.givenName));

  const byPerson = new Map<
    string,
    {
      givenName: string;
      familyName: string;
      email: string;
      roles: PersonaKind[];
    }
  >();
  for (const r of rows) {
    const entry = byPerson.get(r.personId);
    if (entry) {
      entry.roles.push(r.role);
    } else {
      byPerson.set(r.personId, {
        givenName: r.givenName,
        familyName: r.familyName,
        email: r.email,
        roles: [r.role],
      });
    }
  }

  const out: PersonaOption[] = [];
  for (const [personId, { givenName, familyName, email, roles }] of byPerson) {
    const principal = selectPrincipalRole(roles);
    if (!principal) continue;
    out.push({
      personId,
      displayName: `${givenName} ${familyName}`.trim(),
      kind: principal,
      email,
    });
  }
  return out;
}

// Distinct users holding any of the given role kinds with an active
// assignment at `asOf`. Used by the meeting-prep attendance panel as
// the directory-fallback for required roles that have no graph hint
// (e.g., lea_representative — picked from the case_manager /
// administrator pool rather than derived from a student-team edge).
export async function listUsersByRoles(
  db: Database,
  roles: PersonaKind[],
  asOf?: Date,
): Promise<User[]> {
  if (roles.length === 0) return [];
  const ts = asOf ?? new Date();
  const rows = await db
    .selectDistinct({
      id: users.id,
      givenName: users.givenName,
      familyName: users.familyName,
      email: users.email,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .innerJoin(roleAssignments, eq(roleAssignments.personId, users.id))
    .where(
      and(
        inArray(roleAssignments.role, roles),
        or(isNull(roleAssignments.startAt), lte(roleAssignments.startAt, ts)),
        or(isNull(roleAssignments.endAt), gte(roleAssignments.endAt, ts)),
      ),
    )
    .orderBy(asc(users.familyName), asc(users.givenName));
  return rows;
}
