import { notFound } from "next/navigation";
import { getActingPersona } from "@/lib/rights/persona";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getAdminStaff } from "@/db/queries/admin-tables/staff";
import { listAdminAudit } from "@/db/queries/admin-tables/audit";
import { buildRightsSubgraph } from "@/lib/viz/rights-subgraph";
import {
  AdminStaffDetailView,
  type StaffTabKey,
} from "@/components/admin/views/AdminStaffDetailView";
import { AdminRightsPanel } from "@/components/admin/AdminRightsPanel";
import { AdminAuditList } from "@/components/admin/views/AdminAuditList";

export const dynamic = "force-dynamic";

const ALLOWED_TABS: StaffTabKey[] = ["overview", "roles", "caseload", "rights", "audit"];

export default async function StaffDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tabRaw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const activeTab: StaffTabKey =
    tabRaw && (ALLOWED_TABS as string[]).includes(tabRaw) ? (tabRaw as StaffTabKey) : "overview";

  const tenantId = await getActiveTenantId();
  const staff = await getAdminStaff(tenantId, id);
  if (!staff) notFound();

  let rightsSlot: React.ReactNode = null;
  if (activeTab === "rights") {
    const persona = await getActingPersona();
    const sub = await buildRightsSubgraph({
      tenantId,
      persona,
      focusKind: "person",
      focusId: id,
    });
    rightsSlot = (
      <AdminRightsPanel
        subject={{
          kind: "rights-graph",
          id: `person:${id}`,
          label: staff.displayName,
          focusNodeId: sub.focusNodeId,
          nodes: sub.nodes,
          edges: sub.edges,
          personaKind: persona.kind,
          personaNodeId: sub.personaNodeId,
        }}
      />
    );
  }

  let auditSlot: React.ReactNode = null;
  if (activeTab === "audit") {
    const { rows } = await listAdminAudit(tenantId, {
      actorPersonId: id,
      pageSize: 100,
    });
    auditSlot = <AdminAuditList rows={rows} />;
  }

  return (
    <AdminStaffDetailView
      staff={staff}
      activeTab={activeTab}
      rightsSlot={rightsSlot}
      auditSlot={auditSlot}
    />
  );
}
