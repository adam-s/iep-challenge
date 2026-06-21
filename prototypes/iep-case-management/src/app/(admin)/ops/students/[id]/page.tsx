import { notFound } from "next/navigation";
import { getActingPersona } from "@/lib/rights/persona";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getAdminStudent } from "@/db/queries/admin-tables/students";
import { listAdminAudit } from "@/db/queries/admin-tables/audit";
import { buildRightsSubgraph } from "@/lib/viz/rights-subgraph";
import {
  AdminStudentDetailView,
  type StudentTabKey,
} from "@/components/admin/views/AdminStudentDetailView";
import { AdminRightsPanel } from "@/components/admin/AdminRightsPanel";
import { AdminAuditList } from "@/components/admin/views/AdminAuditList";

export const dynamic = "force-dynamic";

const ALLOWED_TABS: StudentTabKey[] = [
  "overview",
  "bio",
  "iep",
  "evaluations",
  "ards",
  "discipline",
  "consents",
  "disclosures",
  "records",
  "family",
  "rights",
  "audit",
];

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tabRaw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const activeTab: StudentTabKey =
    (tabRaw && (ALLOWED_TABS as string[]).includes(tabRaw) ? (tabRaw as StudentTabKey) : "overview");

  const tenantId = await getActiveTenantId();
  const student = await getAdminStudent(tenantId, id);
  if (!student) notFound();

  let rightsSlot: React.ReactNode = null;
  if (activeTab === "rights") {
    const persona = await getActingPersona();
    const sub = await buildRightsSubgraph({
      tenantId,
      persona,
      focusKind: "student",
      focusId: id,
    });
    rightsSlot = (
      <AdminRightsPanel
        subject={{
          kind: "rights-graph",
          id: `student:${id}`,
          label: student.preferredName ?? student.legalName,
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
      resourceKind: "student",
      resourceId: id,
      pageSize: 100,
    });
    auditSlot = <AdminAuditList rows={rows} />;
  }

  return (
    <AdminStudentDetailView
      student={student}
      activeTab={activeTab}
      rightsSlot={rightsSlot}
      auditSlot={auditSlot}
    />
  );
}
