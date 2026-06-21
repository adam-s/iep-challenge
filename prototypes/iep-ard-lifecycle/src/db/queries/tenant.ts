import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { tenants } from "@/db/schema";

/**
 * v1 is single-tenant — return the first tenant's id. Cached after first read.
 */
let cached: string | null = null;

export async function getActiveTenantId(): Promise<string> {
  if (cached) return cached;
  const db = getDb();
  const [row] = await db.select({ id: tenants.id }).from(tenants).limit(1);
  if (!row) {
    throw new Error(
      "No tenant — run `npm run db:seed` to populate the database.",
    );
  }
  cached = row.id;
  return row.id;
}

export async function getTenant(id?: string) {
  const db = getDb();
  const tenantId = id ?? (await getActiveTenantId());
  const [row] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);
  return row ?? null;
}
