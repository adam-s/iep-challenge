import { eq, sql } from "drizzle-orm";
import type { ServiceBasisAttestationState } from "@iep/domain/service-basis";
import type { Database } from "../client";
import { ieps, type Iep } from "../schema/iep";

// OBL-022 service-basis attestation queries — read/write
// `ieps.metadata.serviceBasisAttestation`. Same per-IEP advisory-lock
// pattern as the transition / alt-assessment modules.

export async function acquireIepServiceBasisLock(
  db: Database,
  iepId: string,
): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('iep-service-basis:' || ${iepId}))`,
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

export async function getServiceBasisForIep(
  db: Database,
  iepId: string,
): Promise<ServiceBasisAttestationState | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const meta = (iep.metadata ?? {}) as Record<string, unknown>;
  const state = meta.serviceBasisAttestation as
    | ServiceBasisAttestationState
    | undefined;
  return state ?? undefined;
}

export async function upsertServiceBasisForIep(
  db: Database,
  iepId: string,
  state: ServiceBasisAttestationState,
): Promise<Iep | undefined> {
  const iep = await getIepById(db, iepId);
  if (!iep) return undefined;
  const nextMetadata: Record<string, unknown> = {
    ...(iep.metadata as Record<string, unknown>),
    serviceBasisAttestation: state,
  };
  const [row] = await db
    .update(ieps)
    .set({ metadata: nextMetadata })
    .where(eq(ieps.id, iepId))
    .returning();
  return row;
}
