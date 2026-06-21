import { and, desc, eq, ne, inArray, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  type NewStudentTransfer,
  type StudentTransfer,
  studentTransfers,
} from "../schema/transfer";

// Inter-district transfer queries. The state machine lives in
// @iep/domain/transfer; this layer is persistence + the
// scope-bounded list endpoints used by the queue + per-student detail.

export async function getActiveTransferForStudent(
  db: Database,
  studentId: string,
): Promise<StudentTransfer | undefined> {
  const [row] = await db
    .select()
    .from(studentTransfers)
    .where(
      and(
        eq(studentTransfers.studentId, studentId),
        ne(studentTransfers.status, "closed"),
      ),
    )
    .orderBy(desc(studentTransfers.initiatedAt))
    .limit(1);
  return row;
}

export async function getTransfer(
  db: Database,
  id: string,
): Promise<StudentTransfer | undefined> {
  const [row] = await db
    .select()
    .from(studentTransfers)
    .where(eq(studentTransfers.id, id))
    .limit(1);
  return row;
}

export async function listTransfersForStudent(
  db: Database,
  studentId: string,
): Promise<StudentTransfer[]> {
  return db
    .select()
    .from(studentTransfers)
    .where(eq(studentTransfers.studentId, studentId))
    .orderBy(desc(studentTransfers.initiatedAt));
}

export async function listOpenTransfersForStudents(
  db: Database,
  studentIds: string[],
): Promise<StudentTransfer[]> {
  if (studentIds.length === 0) return [];
  return db
    .select()
    .from(studentTransfers)
    .where(
      and(
        inArray(studentTransfers.studentId, studentIds),
        ne(studentTransfers.status, "closed"),
      ),
    )
    .orderBy(desc(studentTransfers.initiatedAt));
}

export async function listAllTransfers(
  db: Database,
  opts: { limit?: number } = {},
): Promise<StudentTransfer[]> {
  // No limit by default — callers in admin shells that want a bounded
  // "recent transfers" peek pass limit explicitly so a real-district
  // table scan doesn't slip through.
  const q = db
    .select()
    .from(studentTransfers)
    .orderBy(desc(studentTransfers.initiatedAt));
  if (opts.limit != null) {
    return q.limit(Math.max(1, Math.min(500, opts.limit)));
  }
  return q;
}

export async function createTransfer(
  db: Database,
  input: NewStudentTransfer,
): Promise<StudentTransfer> {
  const [row] = await db.insert(studentTransfers).values(input).returning();
  return row;
}

// Conditional UPDATE: only writes if the row is still at `fromStatus`.
// Concurrent transition attempts serialize on the row write and only
// the first one matching the precondition succeeds.
export async function transitionTransferIfStatus(
  db: Database,
  id: string,
  fromStatus: NewStudentTransfer["status"],
  patch: Partial<NewStudentTransfer>,
): Promise<StudentTransfer | undefined> {
  const [row] = await db
    .update(studentTransfers)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(studentTransfers.id, id),
        eq(studentTransfers.status, fromStatus as never),
      ),
    )
    .returning();
  return row;
}

// Per-student advisory lock for the create-transfer flow. Two concurrent
// initiate calls would otherwise both see "no open transfer" and both
// insert; the partial unique index catches the duplicate, but the
// second tx aborts with its own work (audit, etc.). Locking
// upstream avoids that.
export async function acquireStudentTransferLock(
  db: Database,
  studentId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('student-transfer:' || ${studentId}))`,
  );
}
