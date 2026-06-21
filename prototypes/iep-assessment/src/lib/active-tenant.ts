// Resolves the active tenant for unauthenticated dashboard requests.
//
// v1 is unauthed and operates on a single seeded tenant. The dashboard
// pages don't plumb tenantId through forms; they call this helper. When
// auth lands (post-merge), this is replaced by `session.tenantId`. The
// shape of the callers stays the same.
//
// **No module-level cache.** A previous implementation cached the UUID
// in a `let`; that broke under the dev workflow because `npm run db:seed`
// wipes and reinserts the tenants table, leaving the running server with
// a stale UUID and silent empty results across every dashboard page. The
// query below is a single indexed read on a tiny table — postgres pooling
// makes it free.
//
// Picks the most-recently-created tenant when more than one exists.
// Throws if the tenants table is empty — that is a setup error, not a
// runtime branch worth handling silently.

import { desc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { tenants } from "@/db/schema";

export async function getActiveTenantId(): Promise<string> {
  const db = getDb();
  const [row] = await db
    .select({ id: tenants.id })
    .from(tenants)
    .orderBy(desc(tenants.createdAt))
    .limit(1);
  if (!row) {
    throw new Error(
      "no_tenant_found — run `npm run db:seed` to populate the default tenant",
    );
  }
  return row.id;
}
