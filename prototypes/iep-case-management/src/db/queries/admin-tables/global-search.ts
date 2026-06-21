import "server-only";
import { and, eq, ilike, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { graphEdges, orgUnits, persons, students } from "@/db/schema";

export interface GlobalHit {
  kind: "student" | "staff" | "family" | "school";
  id: string;
  displayLabel: string;
  hint: string;
  href: string;
}

export async function adminGlobalSearch(
  tenantId: string,
  q: string,
): Promise<GlobalHit[]> {
  const term = q.trim();
  if (term.length === 0) return [];
  const pattern = `%${term}%`;
  const db = getDb();

  const [studentRows, personRows, familyRows, schoolRows] = await Promise.all([
    db
      .select({
        id: students.id,
        legalName: students.legalName,
        preferredName: students.preferredName,
        gradeLevel: students.gradeLevel,
      })
      .from(students)
      .where(
        and(
          eq(students.tenantId, tenantId),
          or(
            ilike(students.legalName, pattern),
            ilike(students.preferredName, pattern),
          ),
        ),
      )
      .limit(15),
    db
      .selectDistinctOn([persons.id], {
        id: persons.id,
        displayName: persons.displayName,
        email: persons.email,
      })
      .from(persons)
      .where(
        and(
          eq(persons.tenantId, tenantId),
          or(
            ilike(persons.displayName, pattern),
            ilike(persons.email, pattern),
          ),
        ),
      )
      .limit(20),
    db
      .selectDistinctOn([persons.id], {
        id: persons.id,
        displayName: persons.displayName,
      })
      .from(persons)
      .innerJoin(graphEdges, eq(graphEdges.subjectId, persons.id))
      .where(
        and(
          eq(persons.tenantId, tenantId),
          eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
          ilike(persons.displayName, pattern),
        ),
      )
      .limit(15),
    db
      .select({ id: orgUnits.id, name: orgUnits.name, type: orgUnits.type })
      .from(orgUnits)
      .where(
        and(eq(orgUnits.tenantId, tenantId), ilike(orgUnits.name, pattern)),
      )
      .limit(10),
  ]);

  const familyIds = new Set(familyRows.map((r) => r.id));

  const hits: GlobalHit[] = [];
  for (const r of studentRows) {
    hits.push({
      kind: "student",
      id: r.id,
      displayLabel: r.preferredName ?? r.legalName,
      hint: r.gradeLevel ? `Grade ${r.gradeLevel}` : "student",
      href: `/ops/students/${r.id}`,
    });
  }
  for (const r of personRows) {
    const isFamily = familyIds.has(r.id);
    hits.push({
      kind: isFamily ? "family" : "staff",
      id: r.id,
      displayLabel: r.displayName,
      hint: r.email ?? (isFamily ? "legal party" : "staff"),
      href: isFamily ? `/ops/families/${r.id}` : `/ops/staff/${r.id}`,
    });
  }
  for (const r of schoolRows) {
    hits.push({
      kind: "school",
      id: r.id,
      displayLabel: r.name,
      hint: r.type,
      href: `/ops/schools/${r.id}`,
    });
  }
  return hits;
}
