import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../client";
import {
  type NewPriorWrittenNotice,
  type PriorWrittenNotice,
  priorWrittenNotices,
  type PwnDeliveryChannel,
  type PwnStatus,
} from "../schema/pwn";

export async function createPwn(
  db: Database,
  input: NewPriorWrittenNotice,
): Promise<PriorWrittenNotice> {
  const [row] = await db.insert(priorWrittenNotices).values(input).returning();
  return row;
}

export async function listPwns(
  db: Database,
  opts: { limit?: number } = {},
): Promise<PriorWrittenNotice[]> {
  const limit = opts.limit ?? 50;
  return db
    .select()
    .from(priorWrittenNotices)
    .orderBy(desc(priorWrittenNotices.createdAt))
    .limit(limit);
}

export async function getPwn(
  db: Database,
  id: string,
): Promise<PriorWrittenNotice | undefined> {
  const rows = await db
    .select()
    .from(priorWrittenNotices)
    .where(eq(priorWrittenNotices.id, id));
  return rows[0];
}

export async function listPwnsForStudent(
  db: Database,
  studentId: string,
): Promise<PriorWrittenNotice[]> {
  return db
    .select()
    .from(priorWrittenNotices)
    .where(eq(priorWrittenNotices.studentId, studentId))
    .orderBy(desc(priorWrittenNotices.createdAt));
}

// Mark a PWN as delivered. Caller (server action) is responsible for
// running the @iep/domain/pwn `nextPwnStatus` guard FIRST — this query
// also enforces the source-state precondition at the SQL level so two
// concurrent send attempts can't both succeed (the second update sees
// status='delivered' and returns no row). Returns the updated row so
// the caller can audit-emit the after-state in the same transaction.
export async function markPwnDelivered(
  db: Database,
  id: string,
  opts: { deliveredAt: Date; deliveryChannel: PwnDeliveryChannel },
): Promise<PriorWrittenNotice | undefined> {
  const [row] = await db
    .update(priorWrittenNotices)
    .set({
      status: "delivered" satisfies PwnStatus,
      deliveredAt: opts.deliveredAt,
      deliveryChannel: opts.deliveryChannel,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(priorWrittenNotices.id, id),
        eq(priorWrittenNotices.status, "drafted"),
      ),
    )
    .returning();
  return row;
}

// Record parent acknowledgement of a portal-delivered PWN. SQL-level
// precondition ensures only a `delivered` notice can be acknowledged.
export async function markPwnAcknowledged(
  db: Database,
  id: string,
  opts: { acknowledgedAt: Date },
): Promise<PriorWrittenNotice | undefined> {
  const [row] = await db
    .update(priorWrittenNotices)
    .set({
      status: "acknowledged" satisfies PwnStatus,
      acknowledgedAt: opts.acknowledgedAt,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(priorWrittenNotices.id, id),
        eq(priorWrittenNotices.status, "delivered"),
      ),
    )
    .returning();
  return row;
}

// Record the deadline-calendar's "ack window closed" event for
// portal-delivered PWNs. SQL-level precondition guards against marking
// a notice already acknowledged.
export async function markPwnUnacknowledgedAfterWindow(
  db: Database,
  id: string,
): Promise<PriorWrittenNotice | undefined> {
  const [row] = await db
    .update(priorWrittenNotices)
    .set({
      status: "unacknowledged_after_window" satisfies PwnStatus,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(priorWrittenNotices.id, id),
        eq(priorWrittenNotices.status, "delivered"),
      ),
    )
    .returning();
  return row;
}

// Latest PWN that lines up with a specific (student × scope × trigger)
// combo — used to associate a freshly-finalized IEP version with its
// proposing PWN so /family/notices/[id] can show the legal context.
export async function findLatestPwn(
  db: Database,
  opts: {
    studentId: string;
    triggerEvent?: PriorWrittenNotice["triggerEvent"];
    triggerScope?: PriorWrittenNotice["triggerScope"];
  },
): Promise<PriorWrittenNotice | undefined> {
  const conditions = [eq(priorWrittenNotices.studentId, opts.studentId)];
  if (opts.triggerEvent) {
    conditions.push(eq(priorWrittenNotices.triggerEvent, opts.triggerEvent));
  }
  if (opts.triggerScope) {
    conditions.push(eq(priorWrittenNotices.triggerScope, opts.triggerScope));
  }
  const rows = await db
    .select()
    .from(priorWrittenNotices)
    .where(and(...conditions))
    .orderBy(desc(priorWrittenNotices.createdAt))
    .limit(1);
  return rows[0];
}
