import { notFound } from "next/navigation";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getAdminIep } from "@/db/queries/admin-tables/ieps";
import { listAdminAudit } from "@/db/queries/admin-tables/audit";
import { buildProgressReportTrajectory } from "@/db/queries/admin-tables/progress-report-trajectory";
import {
  AdminIepDetailView,
  type IepTabKey,
} from "@/components/admin/views/AdminIepDetailView";
import { AdminAuditList } from "@/components/admin/views/AdminAuditList";
import { AdminStateChartPanel } from "@/components/admin/AdminStateChartPanel";
import { AdminEmptyState } from "@/components/admin/AdminPageBody";
import {
  MACHINE_LEGAL_ANCHOR,
} from "@/lib/viz/machines-registry";

export const dynamic = "force-dynamic";

const ALLOWED_TABS: IepTabKey[] = [
  "overview",
  "goals",
  "services",
  "supports",
  "progress",
  "lifecycle",
  "versions",
  "audit",
];

export default async function IepDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tabRaw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const activeTab: IepTabKey =
    tabRaw && (ALLOWED_TABS as string[]).includes(tabRaw) ? (tabRaw as IepTabKey) : "overview";

  const tenantId = await getActiveTenantId();
  const iep = await getAdminIep(tenantId, id);
  if (!iep) notFound();

  let lifecycleSlot: React.ReactNode = null;
  if (activeTab === "lifecycle") {
    if (iep.progressReports.length === 0) {
      lifecycleSlot = (
        <AdminEmptyState>
          No progress reports yet for this IEP version — nothing to trace through the
          lifecycle machine. The machine itself lives at <code>/ops/atlas</code>.
        </AdminEmptyState>
      );
    } else {
      const mostRecent = iep.progressReports[0];
      const { currentState, trajectory } = await buildProgressReportTrajectory({
        tenantId,
        progressReportId: mostRecent.id,
        iepVersionId: iep.versionId,
      });
      lifecycleSlot = (
        <AdminStateChartPanel
          subject={{
            kind: "state-chart",
            id: `progress-report:${mostRecent.id}`,
            label: `Progress report · ${new Date(mostRecent.windowStart).toLocaleDateString()} → ${new Date(mostRecent.windowEnd).toLocaleDateString()}`,
            machineId: "progress-report",
            currentState,
            trajectory,
            legalAnchor: MACHINE_LEGAL_ANCHOR["progress-report"],
          }}
        />
      );
    }
  }

  let auditSlot: React.ReactNode = null;
  if (activeTab === "audit") {
    const { rows } = await listAdminAudit(tenantId, {
      resourceKind: "iep_version",
      resourceId: id,
      pageSize: 100,
    });
    auditSlot = <AdminAuditList rows={rows} />;
  }

  return (
    <AdminIepDetailView
      iep={iep}
      activeTab={activeTab}
      lifecycleSlot={lifecycleSlot}
      auditSlot={auditSlot}
    />
  );
}
