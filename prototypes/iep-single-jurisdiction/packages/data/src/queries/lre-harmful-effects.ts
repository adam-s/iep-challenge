import { eq, sql } from "drizzle-orm";
import type { LREHarmfulEffectsState } from "@iep/domain/lre";
import type { Database } from "../client";
import { ieps, type Iep } from "../schema/iep";

// OBL-027 LRE harmful-effects analysis queries — read/write
// `ieps.metadata.lreHarmfulEffectsAnalysis`. Same per-IEP advisory-lock
// pattern as transition / alt-assessment / service-basis.

export async function acquireIepLreLock(
  db: Database,
  iepId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('iep-lre-harmful-effects:' || ${iepId}))`,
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

export async function getLreHarmfulEffectsForIep(
  db: Database,
  iepId: string,
): Promise<LREHarmfulEffectsState | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const meta = (iep.metadata ?? {}) as Record<string, unknown>;
  const state = meta.lreHarmfulEffectsAnalysis as
    | LREHarmfulEffectsState
    | undefined;
  return state ?? undefined;
}

export async function upsertLreHarmfulEffectsForIep(
  db: Database,
  iepId: string,
  state: LREHarmfulEffectsState,
): Promise<Iep | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const nextMetadata: Record<string, unknown> = {
    ...(iep.metadata as Record<string, unknown>),
    lreHarmfulEffectsAnalysis: state,
  };
  const [row] = await db
    .update(ieps)
    .set({ metadata: nextMetadata })
    .where(eq(ieps.id, iepId))
    .returning();
  return row;
}
