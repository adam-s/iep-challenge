import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { persons, tenants } from "@/db/schema";
import type { Persona } from "./types";

// Phase B: until persona-selection cookies land (phase C, mirroring
// iep-rights-graph's getActingPersona), we hard-pick the first case manager
// in the first tenant. The function returns the tenantId alongside the
// persona because nearly every downstream query needs both.
export async function loadActingPersona(): Promise<{
  tenantId: string;
  persona: Persona;
} | null> {
  const db = getDb();
  const [t] = await db.select().from(tenants).limit(1);
  if (!t) return null;
  const [p] = await db
    .select()
    .from(persons)
    .where(eq(persons.kind, "case_manager"))
    .limit(1);
  if (!p) return null;
  return {
    tenantId: t.id,
    persona: {
      id: p.id,
      displayName: p.displayName,
      shortLabel: p.shortLabel,
      kind: "case_manager",
    },
  };
}
