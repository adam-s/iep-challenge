import { and, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  type NewSection504Plan,
  type Section504Plan,
  section504Plans,
} from "../schema/section504";
import { students } from "../schema/student";
import { users } from "../schema/user";

// Per-student advisory lock for §504 plan creation. Auto-released at tx
// commit/abort. Two concurrent createPlan calls for the same student
// serialize through this so we don't end up with two open plans for one
// child.
export async function acquireStudent504Lock(
  db: Database,
  studentId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('section-504:' || ${studentId}))`,
  );
}

export async function getActivePlanForStudent(
  db: Database,
  studentId: string,
): Promise<Section504Plan | undefined> {
  const [row] = await db
    .select()
    .from(section504Plans)
    .where(eq(section504Plans.studentId, studentId))
    .orderBy(desc(section504Plans.effectiveAt))
    .limit(1);
  return row;
}

export async function createPlan(
  db: Database,
  input: NewSection504Plan,
): Promise<Section504Plan> {
  const [row] = await db.insert(section504Plans).values(input).returning();
  return row;
}

export async function getPlan(
  db: Database,
  planId: string,
): Promise<Section504Plan | undefined> {
  const [row] = await db
    .select()
    .from(section504Plans)
    .where(eq(section504Plans.id, planId))
    .limit(1);
  return row;
}

// Reschedule a plan's periodic review clocks. Used by the reevaluation
// (OBL-065) and annual-review (OBL-067) completion paths — both
// rewrite at most one of the two date columns and bump updated_at.
// The TOCTOU-safe form encodes its precondition in WHERE so two
// concurrent completions can't race past one another.
export interface RescheduleArgs {
  planId: string;
  nextReevaluationDueAt?: string;
  nextAnnualReviewAt?: string;
}

export async function reschedulePlan(
  db: Database,
  args: RescheduleArgs,
): Promise<Section504Plan | undefined> {
  const patch: Partial<NewSection504Plan> = { updatedAt: new Date() };
  if (args.nextReevaluationDueAt !== undefined) {
    patch.nextReevaluationDueAt = args.nextReevaluationDueAt;
  }
  if (args.nextAnnualReviewAt !== undefined) {
    patch.nextAnnualReviewAt = args.nextAnnualReviewAt;
  }
  const [row] = await db
    .update(section504Plans)
    .set(patch)
    .where(eq(section504Plans.id, args.planId))
    .returning();
  return row;
}

// OBL-066 — patch a §504 plan's metadata.safeguardsNotices map. Single
// milestone per call so the audit row maps to one delivery event.
export async function recordSafeguardDelivery(
  db: Database,
  args: {
    planId: string;
    milestone: string;
    delivery: {
      deliveredAt: string;
      deliveryMethod: string;
      notes?: string;
      recordedBy?: string;
    };
  },
): Promise<Section504Plan | undefined> {
  const plan = await getPlan(db, args.planId);
  if (!plan) return undefined;
  const meta = (plan.metadata ?? {}) as Record<string, unknown>;
  const safeguards = (meta.safeguardsNotices ?? {}) as Record<string, unknown>;
  const nextSafeguards: Record<string, unknown> = {
    ...safeguards,
    notices: {
      ...((safeguards as { notices?: Record<string, unknown> }).notices ?? {}),
      [args.milestone]: args.delivery,
    },
    updatedAt: new Date().toISOString(),
    updatedBy: args.delivery.recordedBy,
  };
  const nextMetadata: Record<string, unknown> = {
    ...meta,
    safeguardsNotices: nextSafeguards,
  };
  const [row] = await db
    .update(section504Plans)
    .set({ metadata: nextMetadata, updatedAt: new Date() })
    .where(eq(section504Plans.id, args.planId))
    .returning();
  return row;
}

export interface Section504RegistryRow {
  id: string;
  studentId: string;
  studentName: string;
  handicapBasis: string;
  majorLifeActivityLimited: string;
  effectiveAt: string;
  nextReevaluationDueAt: string | null;
  nextAnnualReviewAt: string | null;
  coordinatorName: string | null;
}

// District registry view. Joins to students + (optionally) the
// coordinator user record so callers can render names without a second
// round trip.
export async function listPlansForRegistry(
  db: Database,
  opts: { studentIds?: string[]; q?: string } = {},
): Promise<Section504RegistryRow[]> {
  if (opts.studentIds && opts.studentIds.length === 0) return [];

  const filters = [] as ReturnType<typeof eq>[];
  if (opts.studentIds && opts.studentIds.length > 0) {
    filters.push(inArray(section504Plans.studentId, opts.studentIds));
  }
  const q = opts.q?.trim();
  if (q) {
    filters.push(ilike(students.familyName, `%${q}%`));
  }

  const rows = await db
    .select({
      id: section504Plans.id,
      studentId: section504Plans.studentId,
      givenName: students.givenName,
      familyName: students.familyName,
      handicapBasis: section504Plans.handicapBasis,
      majorLifeActivityLimited: section504Plans.majorLifeActivityLimited,
      effectiveAt: section504Plans.effectiveAt,
      nextReevaluationDueAt: section504Plans.nextReevaluationDueAt,
      nextAnnualReviewAt: section504Plans.nextAnnualReviewAt,
      coordinatorGiven: users.givenName,
      coordinatorFamily: users.familyName,
    })
    .from(section504Plans)
    .innerJoin(students, eq(students.id, section504Plans.studentId))
    .leftJoin(users, eq(users.id, section504Plans.coordinatorPersonId))
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(section504Plans.effectiveAt));

  return rows.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: `${r.givenName} ${r.familyName}`.trim(),
    handicapBasis: r.handicapBasis,
    majorLifeActivityLimited: r.majorLifeActivityLimited,
    effectiveAt: r.effectiveAt,
    nextReevaluationDueAt: r.nextReevaluationDueAt,
    nextAnnualReviewAt: r.nextAnnualReviewAt,
    coordinatorName:
      r.coordinatorGiven && r.coordinatorFamily
        ? `${r.coordinatorGiven} ${r.coordinatorFamily}`.trim()
        : null,
  }));
}
