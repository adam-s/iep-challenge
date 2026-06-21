import { eq, sql } from "drizzle-orm";
import type {
  AutismSupplement,
  ViSupplement,
} from "@iep/domain/supplements";
import type { Database } from "../client";
import { ieps, type Iep } from "../schema/iep";

// Autism + VI supplements live on ieps.metadata jsonb. The IEP is the
// authoritative anchor — an autism-eligible student carries one
// consideration record across versions, just like transition
// consideration. If an amendment changes the consideration, the
// upsert replaces the whole sub-object.

// Per-IEP advisory lock for the read-modify-write of
// ieps.metadata.{autismSupplement | viSupplement}. Auto-released at tx
// commit/abort. Two concurrent saves on the same IEP serialize through
// this so neither clobbers the other.
export async function acquireIepSupplementLock(
  db: Database,
  iepId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('iep-supplement:' || ${iepId}))`,
  );
}

async function getIepById(
  db: Database,
  iepId: string,
): Promise<Iep | undefined> {
  const [row] = await db.select().from(ieps).where(eq(ieps.id, iepId)).limit(1);
  return row;
}

export async function getAutismSupplementForIep(
  db: Database,
  iepId: string,
): Promise<AutismSupplement | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const meta = (iep.metadata ?? {}) as Record<string, unknown>;
  return meta.autismSupplement as AutismSupplement | undefined;
}

export async function getViSupplementForIep(
  db: Database,
  iepId: string,
): Promise<ViSupplement | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const meta = (iep.metadata ?? {}) as Record<string, unknown>;
  return meta.viSupplement as ViSupplement | undefined;
}

export async function upsertAutismSupplement(
  db: Database,
  iepId: string,
  state: AutismSupplement,
): Promise<Iep | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const nextMetadata: Record<string, unknown> = {
    ...(iep.metadata as Record<string, unknown>),
    autismSupplement: state,
  };
  const [row] = await db
    .update(ieps)
    .set({ metadata: nextMetadata })
    .where(eq(ieps.id, iepId))
    .returning();
  return row;
}

export async function upsertViSupplement(
  db: Database,
  iepId: string,
  state: ViSupplement,
): Promise<Iep | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const nextMetadata: Record<string, unknown> = {
    ...(iep.metadata as Record<string, unknown>),
    viSupplement: state,
  };
  const [row] = await db
    .update(ieps)
    .set({ metadata: nextMetadata })
    .where(eq(ieps.id, iepId))
    .returning();
  return row;
}
