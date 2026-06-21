import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdminStaff } from "@/db/queries/admin-tables/staff";
import { AdminStaffListView } from "@/components/admin/views/AdminStaffListView";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdminStaff(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminStaffListView rows={rows} total={total} pageSize={PAGE_SIZE} state={state} />
  );
}
