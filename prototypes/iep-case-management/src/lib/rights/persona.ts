import { cookies } from "next/headers";
import { and, eq, gt, isNull, lte, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { graphEdges, persons, roleAssignments } from "@/db/schema";
import type { ActingPersona, PersonaKind } from "@/types/graph";

export const PERSONA_COOKIE = "iep_rg_persona";

// roleTypeEnum (11 values) → PersonaKind (7 values).
// transition_designee maps to case_manager (closest functional overlap on transition planning).
// interpreter, advocate, auditor → administrator-shaped read-broad role.
// parent → family.
const ROLE_TYPE_TO_PERSONA: Record<string, PersonaKind> = {
  gen_ed_teacher: "gen_ed_teacher",
  special_ed_teacher: "special_ed_teacher",
  case_manager: "case_manager",
  related_service_provider: "related_service_provider",
  administrator: "administrator",
  evaluator: "evaluator",
  transition_designee: "case_manager",
  interpreter: "administrator",
  advocate: "family",
  parent: "family",
  auditor: "administrator",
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

/**
 * If a person has an active IS_LEGAL_PARTY_FOR edge for any student, they
 * are acting as family for that student — and the family-side surfaces
 * are the right home regardless of any staff role assignment. Red-team
 * #14: surrogate-advocate Carol Jensen has `roleType: transition_designee`
 * (so the old mapping classified her as case_manager), but she's appointed
 * as Eli Park's surrogate parent and needs to act as family.
 *
 * Returns true if any active legal-party edge exists. "Active" means
 * `end_at` is null or in the future, and `start_at` is null or in the past.
 */
async function hasActiveLegalPartyEdge(personId: string): Promise<boolean> {
  const db = getDb();
  const now = new Date();
  const row = await db
    .select({ id: graphEdges.id })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        eq(graphEdges.subjectId, personId),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, now)),
        or(isNull(graphEdges.startAt), lte(graphEdges.startAt, now)),
      ),
    )
    .limit(1);
  return row.length > 0;
}

async function resolveKind(personId: string): Promise<PersonaKind> {
  // Legal-party edge wins — surrogates / aged-in adult students / foster
  // parents who happen to also have a staff role still act as family on
  // family surfaces.
  if (await hasActiveLegalPartyEdge(personId)) {
    return "family";
  }
  const db = getDb();
  const role = await db
    .select({ roleType: roleAssignments.roleType })
    .from(roleAssignments)
    .where(eq(roleAssignments.personId, personId))
    .limit(1);
  if (role.length > 0) {
    return ROLE_TYPE_TO_PERSONA[role[0].roleType] ?? "family";
  }
  // No role assignment — likely a guardian.
  return "family";
}

/**
 * List the personas the user can switch to. Surfaces one row per
 * (person + first role) so the dropdown stays small.
 */
export async function listPersonaOptions(): Promise<
  Array<{ personId: string; displayName: string; kind: PersonaKind }>
> {
  const db = getDb();
  const now = new Date();
  const peopleWithRole = await db
    .select({
      id: persons.id,
      name: persons.displayName,
      roleType: roleAssignments.roleType,
    })
    .from(persons)
    .leftJoin(roleAssignments, eq(roleAssignments.personId, persons.id));

  // Load active legal-party edges in one query so the listing is O(n + e)
  // not O(n × queries). Mirrors hasActiveLegalPartyEdge() above for the
  // surrogate / aged-in-adult / foster case. Red-team #14.
  const legalPartyRows = await db
    .select({ subjectId: graphEdges.subjectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, now)),
        or(isNull(graphEdges.startAt), lte(graphEdges.startAt, now)),
      ),
    );
  const familyPersonIds = new Set(legalPartyRows.map((r) => r.subjectId));

  const seen = new Set<string>();
  const out: Array<{ personId: string; displayName: string; kind: PersonaKind }> = [];
  for (const r of peopleWithRole) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    // Legal-party edge wins. A person who is both staff and a parent
    // appears once as `family`; the switcher needs a per-context switch
    // for the dual-role case, which is P3 backlog.
    const kind = familyPersonIds.has(r.id)
      ? "family"
      : r.roleType
        ? (ROLE_TYPE_TO_PERSONA[r.roleType] ?? "family")
        : "family";
    out.push({ personId: r.id, displayName: r.name, kind });
  }
  const order: PersonaKind[] = [
    "administrator",
    "case_manager",
    "special_ed_teacher",
    "gen_ed_teacher",
    "related_service_provider",
    "evaluator",
    "family",
  ];
  out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return out;
}
