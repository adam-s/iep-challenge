import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdminSchools } from "@/db/queries/admin-tables/schools";
import { AdminSchoolsListView } from "@/components/admin/views/AdminSchoolsListView";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function SchoolsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdminSchools(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminSchoolsListView rows={rows} total={total} pageSize={PAGE_SIZE} state={state} />
  );
}
