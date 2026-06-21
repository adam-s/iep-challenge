import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Database } from "../client";
import {
  type NewRecordsRequest,
  type RecordsRequest,
  recordsRequests,
} from "../schema/records-request";

// Default response window is 45 calendar days per 34 CFR §300.613.
// The "next meeting - 1 day" tightening rule lives at the caller when
// a meeting query is in scope.
const DEFAULT_RESPONSE_DAYS = 45;

export async function createRecordsRequest(
  db: Database,
  input: Omit<NewRecordsRequest, "responseDueAt"> & { responseDueAt?: Date },
): Promise<RecordsRequest> {
  const requestedAt = input.requestedAt ?? new Date();
  const responseDueAt =
    input.responseDueAt ??
    new Date(requestedAt.getTime() + DEFAULT_RESPONSE_DAYS * 86_400_000);
  const [row] = await db
    .insert(recordsRequests)
    .values({ ...input, requestedAt, responseDueAt })
    .returning();
  return row;
}

export async function getRecordsRequest(
  db: Database,
  id: string,
): Promise<RecordsRequest | undefined> {
  const rows = await db
    .select()
    .from(recordsRequests)
    .where(eq(recordsRequests.id, id));
  return rows[0];
}

export async function listRequestsForPerson(
  db: Database,
  personId: string,
): Promise<RecordsRequest[]> {
  return db
    .select()
    .from(recordsRequests)
    .where(eq(recordsRequests.requestingPartyPersonId, personId))
    .orderBy(desc(recordsRequests.requestedAt));
}

export async function listOpenRequestsForStudents(
  db: Database,
  studentIds: string[],
): Promise<RecordsRequest[]> {
  if (studentIds.length === 0) return [];
  return db
    .select()
    .from(recordsRequests)
    .where(
      and(
        inArray(recordsRequests.studentId, studentIds),
        // "Open" = not yet delivered/explained/closed.
        inArray(recordsRequests.status, ["received", "producing"]),
      ),
    )
    .orderBy(asc(recordsRequests.responseDueAt));
}
