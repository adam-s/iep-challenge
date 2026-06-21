import { eq, sql } from "drizzle-orm";
import type { AltAssessmentState } from "@iep/domain/alt-assessment";
import type { Database } from "../client";
import { ieps, type Iep } from "../schema/iep";

// OBL-029 alternate-assessment queries — read/write
// `ieps.metadata.alternateAssessment`. Same shape contract as the
// transition module: per-IEP advisory lock around the read-modify-write
// of the metadata jsonb so concurrent upserts on the same IEP serialize.

export async function acquireIepAltAssessmentLock(
  db: Database,
  iepId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('iep-alt-assessment:' || ${iepId}))`,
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

export async function getAltAssessmentForIep(
  db: Database,
  iepId: string,
): Promise<AltAssessmentState | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const meta = (iep.metadata ?? {}) as Record<string, unknown>;
  const state = meta.alternateAssessment as AltAssessmentState | undefined;
  return state ?? undefined;
}

export async function upsertAltAssessmentForIep(
  db: Database,
  iepId: string,
  state: AltAssessmentState,
): Promise<Iep | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const nextMetadata: Record<string, unknown> = {
    ...(iep.metadata as Record<string, unknown>),
    alternateAssessment: state,
  };
  const [row] = await db
    .update(ieps)
    .set({ metadata: nextMetadata })
    .where(eq(ieps.id, iepId))
    .returning();
  return row;
}
