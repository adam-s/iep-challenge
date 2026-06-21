import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "../client";
import {
  type ConsentRecord,
  type NewConsentRecord,
  consentRecords,
} from "../schema/consent";

export async function getConsent(
  db: Database,
  id: string,
): Promise<ConsentRecord | undefined> {
  const rows = await db
    .select()
    .from(consentRecords)
    .where(eq(consentRecords.id, id));
  return rows[0];
}

export async function createConsent(
  db: Database,
  input: NewConsentRecord,
): Promise<ConsentRecord> {
  const [row] = await db.insert(consentRecords).values(input).returning();
  return row;
}

// Requested consents addressed to one consenting party (parent /
// guardian / self_student). The status filter narrows to "requested"
// — the family home only surfaces consents still waiting on a
// decision.
export async function listRequestedConsentsForPerson(
  db: Database,
  consentingPartyPersonId: string,
): Promise<ConsentRecord[]> {
  return db
    .select()
    .from(consentRecords)
    .where(
      and(
        eq(consentRecords.consentingPartyPersonId, consentingPartyPersonId),
        eq(consentRecords.status, "requested"),
      ),
    );
}

export async function listConsentsForStudents(
  db: Database,
  studentIds: string[],
): Promise<ConsentRecord[]> {
  if (studentIds.length === 0) return [];
  return db
    .select()
    .from(consentRecords)
    .where(inArray(consentRecords.studentId, studentIds));
}

export async function recordConsentDecision(
  db: Database,
  id: string,
  decision: "received" | "refused",
  at: Date = new Date(),
): Promise<ConsentRecord | undefined> {
  const [row] = await db
    .update(consentRecords)
    .set({
      status: decision,
      effectiveAt: at,
      updatedAt: new Date(),
    })
    .where(eq(consentRecords.id, id))
    .returning();
  return row;
}
