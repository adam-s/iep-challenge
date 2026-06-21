import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdminAudit } from "@/db/queries/admin-tables/audit";
import { AdminAuditListView } from "@/components/admin/views/AdminComplianceListViews";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 100;

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdminAudit(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminAuditListView rows={rows} total={total} pageSize={PAGE_SIZE} state={state} />
  );
}
