import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { persons, roleAssignments } from "@/db/schema";
import type { ActingPersona, PersonaKind } from "@/types/graph";

export const PERSONA_COOKIE = "iep_rg_persona";

const ROLE_TYPE_TO_PERSONA: Record<string, PersonaKind> = {
  teacher: "teacher",
  case_manager: "case_manager",
  specialist: "specialist",
  administrator: "administrator",
  auditor: "auditor",
  parent: "guardian",
};

/**
 * Resolve the acting persona from the cookie. Falls back to the first
 * administrator in the tenant so the dashboard is usable on first load.
 */
export async function getActingPersona(): Promise<ActingPersona> {
  const cookieStore = await cookies();
  const personId = cookieStore.get(PERSONA_COOKIE)?.value;
  const db = getDb();

  if (personId) {
    const row = await db
      .select()
      .from(persons)
      .where(eq(persons.id, personId))
      .limit(1);
    if (row.length > 0) {
      const kind = await resolveKind(row[0].id);
      return {
        personId: row[0].id,
        displayName: row[0].displayName,
        kind,
      };
    }
  }

  // Default: first administrator we find.
  const admin = await db
    .select({
      id: persons.id,
      displayName: persons.displayName,
    })
    .from(persons)
    .innerJoin(roleAssignments, eq(roleAssignments.personId, persons.id))
    .where(eq(roleAssignments.roleType, "administrator"))
    .limit(1);
  if (admin.length > 0) {
    return {
      personId: admin[0].id,
      displayName: admin[0].displayName,
      kind: "administrator",
    };
  }

  // Total fallback: any person.
  const anyone = await db
    .select({ id: persons.id, displayName: persons.displayName })
    .from(persons)
    .limit(1);
  if (anyone.length === 0) {
    throw new Error(
      "No persons in tenant — run `npm run db:seed` to populate fixtures.",
    );
  }
  return {
    personId: anyone[0].id,
    displayName: anyone[0].displayName,
    kind: "administrator",
  };
}

async function resolveKind(personId: string): Promise<PersonaKind> {
  const db = getDb();
  const role = await db
    .select({ roleType: roleAssignments.roleType })
    .from(roleAssignments)
    .where(eq(roleAssignments.personId, personId))
    .limit(1);
  if (role.length > 0) {
    return ROLE_TYPE_TO_PERSONA[role[0].roleType] ?? "guardian";
  }
  // No role assignment — likely a guardian.
  return "guardian";
}

/**
 * List the personas the user can switch to. Surfaces one row per
 * (person + first role) so the dropdown stays small.
 */
export async function listPersonaOptions(): Promise<
  Array<{ personId: string; displayName: string; kind: PersonaKind }>
> {
  const db = getDb();
  const peopleWithRole = await db
    .select({
      id: persons.id,
      name: persons.displayName,
      roleType: roleAssignments.roleType,
    })
    .from(persons)
    .leftJoin(roleAssignments, eq(roleAssignments.personId, persons.id));

  const seen = new Set<string>();
  const out: Array<{ personId: string; displayName: string; kind: PersonaKind }> = [];
  for (const r of peopleWithRole) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const kind = r.roleType
      ? (ROLE_TYPE_TO_PERSONA[r.roleType] ?? "guardian")
      : "guardian";
    out.push({ personId: r.id, displayName: r.name, kind });
  }
  // Stable sort: admins first, then case managers, teachers, specialists, guardians, auditors.
  const order: PersonaKind[] = [
    "administrator",
    "case_manager",
    "teacher",
    "specialist",
    "guardian",
    "auditor",
  ];
  out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return out;
}
