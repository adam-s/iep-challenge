import { eq, sql } from "drizzle-orm";
import type { SAIPlanState } from "@iep/domain/sai";
import type { Database } from "../client";
import { ieps, type Iep } from "../schema/iep";

// OBL-032 SAI plan queries — read/write `ieps.metadata.saiPlan`. Same
// per-IEP advisory-lock pattern as the other ieps.metadata.* surfaces.

export async function acquireIepSaiLock(
  db: Database,
  iepId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('iep-sai-plan:' || ${iepId}))`,
  );
}

async function getIepById(db: Database, iepId: string): Promise<Iep | undefined> {
  const [row] = await db
    .select()
    .from(ieps)
    .where(eq(ieps.id, iepId))
    .limit(1);
  return row;
}

export async function getSaiPlanForIep(
  db: Database,
  iepId: string,
): Promise<SAIPlanState | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const meta = (iep.metadata ?? {}) as Record<string, unknown>;
  const state = meta.saiPlan as SAIPlanState | undefined;
  return state ?? undefined;
}

export async function upsertSaiPlanForIep(
  db: Database,
  iepId: string,
  state: SAIPlanState,
): Promise<Iep | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const nextMetadata: Record<string, unknown> = {
    ...(iep.metadata as Record<string, unknown>),
    saiPlan: state,
  };
  const [row] = await db
    .update(ieps)
    .set({ metadata: nextMetadata })
    .where(eq(ieps.id, iepId))
    .returning();
  return row;
}
