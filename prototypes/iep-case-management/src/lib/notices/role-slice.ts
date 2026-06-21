// OBL-044 / OBL-008 — per-implementer slice of a finalized IEP version.
//
// Reads supports + services attached to one iep_version and returns, for each
// distinct responsible person (= a real persons.id that landed in either
// support_obligations.responsible_party_id or service_plans.provider_id), the
// rows that person personally owns. Deterministic + tenant-scoped. The caller
// then writes one implementation_notice per recipient with the slice payload.

import { and, eq } from "drizzle-orm";
import type { PgTransaction } from "drizzle-orm/pg-core";
import { servicePlans, supportObligations } from "@/db/schema";

export type RoleSliceSupport = {
  obligationId: string;
  label: string;
  frequency: string | null;
  settingScope: string | null;
};

export type RoleSliceService = {
  planId: string;
  serviceType: string;
  minutes: number | null;
  frequency: string | null;
  location: string | null;
};

export type RoleAssignmentSlice = {
  supports: RoleSliceSupport[];
  services: RoleSliceService[];
};

export type RecipientSlice = {
  recipientPersonId: string;
  slice: RoleAssignmentSlice;
};

type SupportRow = {
  id: string;
  description: string;
  frequency: string | null;
  settingScope: string | null;
  responsiblePartyKind: string | null;
  responsiblePartyId: string | null;
};

type ServiceRow = {
  id: string;
  serviceType: string;
  minutes: number | null;
  frequency: string | null;
  location: string | null;
  providerKind: string | null;
  providerId: string | null;
};

// Pure variant — given rows, produce one slice per distinct person who owns
// any support or service. A "person" here is responsiblePartyKind/providerKind
// === "person" with a non-null id; team/role-level assignments are skipped
// (they need a separate fan-out path keyed by team membership).
export function sliceByRecipient(
  supports: SupportRow[],
  services: ServiceRow[],
): RecipientSlice[] {
  const buckets = new Map<string, RoleAssignmentSlice>();
  const get = (personId: string): RoleAssignmentSlice => {
    let b = buckets.get(personId);
    if (!b) {
      b = { supports: [], services: [] };
      buckets.set(personId, b);
    }
    return b;
  };

  for (const s of supports) {
    if (s.responsiblePartyKind === "person" && s.responsiblePartyId) {
      get(s.responsiblePartyId).supports.push({
        obligationId: s.id,
        label: s.description,
        frequency: s.frequency,
        settingScope: s.settingScope,
      });
    }
  }
  for (const sp of services) {
    if (sp.providerKind === "person" && sp.providerId) {
      get(sp.providerId).services.push({
        planId: sp.id,
        serviceType: sp.serviceType,
        minutes: sp.minutes,
        frequency: sp.frequency,
        location: sp.location,
      });
    }
  }
  return [...buckets.entries()]
    .map(([recipientPersonId, slice]) => ({ recipientPersonId, slice }))
    .sort((a, b) => a.recipientPersonId.localeCompare(b.recipientPersonId));
}

/**
 * Plan a fan-out: given the slices computed for a version and the set of
 * existing notice recipients on that version, decide which slices need
 * INSERT (new recipient), which need UPDATE (recipient already has a
 * notice — refresh the slice), and how many genuinely new notices the
 * caller should report.
 *
 * Extracted from the finalize route for testability — the DB calls
 * surrounding this logic are mechanical; the decision shape isn't.
 */
export type FanoutPlan = {
  toInsert: RecipientSlice[];
  toUpdate: RecipientSlice[];
  fannedOutCount: number;
};

export function planFanout(
  slices: RecipientSlice[],
  existingRecipientIds: Set<string>,
): FanoutPlan {
  const toInsert: RecipientSlice[] = [];
  const toUpdate: RecipientSlice[] = [];
  for (const r of slices) {
    if (existingRecipientIds.has(r.recipientPersonId)) {
      toUpdate.push(r);
    } else {
      toInsert.push(r);
    }
  }
  return { toInsert, toUpdate, fannedOutCount: toInsert.length };
}

// DB-backed variant used by the finalize fan-out.
export async function buildRoleSlicesForVersion(
  tx: PgTransaction<any, any, any>,
  tenantId: string,
  iepVersionId: string,
): Promise<RecipientSlice[]> {
  const supportsRows = (await tx
    .select({
      id: supportObligations.id,
      description: supportObligations.description,
      frequency: supportObligations.frequency,
      settingScope: supportObligations.settingScope,
      responsiblePartyKind: supportObligations.responsiblePartyKind,
      responsiblePartyId: supportObligations.responsiblePartyId,
    })
    .from(supportObligations)
    .where(
      and(
        eq(supportObligations.tenantId, tenantId),
        eq(supportObligations.iepVersionId, iepVersionId),
      ),
    )) as unknown as SupportRow[];

  const serviceRows = (await tx
    .select({
      id: servicePlans.id,
      serviceType: servicePlans.serviceType,
      minutes: servicePlans.minutes,
      frequency: servicePlans.frequency,
      location: servicePlans.location,
      providerKind: servicePlans.providerKind,
      providerId: servicePlans.providerId,
    })
    .from(servicePlans)
    .where(
      and(
        eq(servicePlans.tenantId, tenantId),
        eq(servicePlans.iepVersionId, iepVersionId),
      ),
    )) as unknown as ServiceRow[];

  return sliceByRecipient(supportsRows, serviceRows);
}
