import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdminSurrogates } from "@/db/queries/admin-tables/compliance";
import { AdminSurrogatesListView } from "@/components/admin/views/AdminComplianceListViews";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 50;

export default async function SurrogatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdminSurrogates(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminSurrogatesListView rows={rows} total={total} pageSize={PAGE_SIZE} state={state} />
  );
}
