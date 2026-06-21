import { and, desc, eq, sql } from "drizzle-orm";
import type { TransitionConsiderationState } from "@iep/domain/transition";
import type { Database } from "../client";
import { ieps, iepVersions, type Iep, type IepVersion } from "../schema/iep";

// Transition queries — read/write `ieps.metadata.transitionConsideration`
// + read the active iep_versions row that the consideration anchors on.

// Per-IEP advisory lock for the read-modify-write of
// ieps.metadata.transitionConsideration. Auto-releases at tx
// commit/abort. Two concurrent upserts on the same IEP serialize
// through this so neither clobbers the other.
export async function acquireIepTransitionLock(
  db: Database,
  iepId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('iep-transition:' || ${iepId}))`,
  );
}

export async function getActiveEffectiveVersionForStudent(
  db: Database,
  studentId: string,
): Promise<(IepVersion & { iepId: string }) | undefined> {
  const [row] = await db
    .select({
      id: iepVersions.id,
      iepId: iepVersions.iepId,
      versionNumber: iepVersions.versionNumber,
      approvalState: iepVersions.approvalState,
      currentSnapshot: iepVersions.currentSnapshot,
      effectiveAt: iepVersions.effectiveAt,
      supersededAt: iepVersions.supersededAt,
      summary: iepVersions.summary,
      createdAt: iepVersions.createdAt,
      updatedAt: iepVersions.updatedAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(ieps.studentId, studentId),
        eq(iepVersions.approvalState, "effective"),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt))
    .limit(1);
  return row;
}

export async function getIepById(
  db: Database,
  iepId: string,
): Promise<Iep | undefined> {
  const [row] = await db
    .select()
    .from(ieps)
    .where(eq(ieps.id, iepId))
    .limit(1);
  return row;
}

export async function getTransitionForIep(
  db: Database,
  iepId: string,
): Promise<TransitionConsiderationState | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const meta = (iep.metadata ?? {}) as Record<string, unknown>;
  const state = meta.transitionConsideration as
    | TransitionConsiderationState
    | undefined;
  return state ?? undefined;
}

export async function upsertTransitionForIep(
  db: Database,
  iepId: string,
  state: TransitionConsiderationState,
): Promise<Iep | undefined> {
  // Read-modify-write of the iep.metadata jsonb. The whole-row replace
  // is fine here — we serialize on the iepId via the server action's
  // tx, and the column is small.
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const nextMetadata: Record<string, unknown> = {
    ...(iep.metadata as Record<string, unknown>),
    transitionConsideration: state,
  };
  const [row] = await db
    .update(ieps)
    .set({ metadata: nextMetadata })
    .where(eq(ieps.id, iepId))
    .returning();
  return row;
}
