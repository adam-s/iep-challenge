import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdminFamilies } from "@/db/queries/admin-tables/families";
import { AdminFamiliesListView } from "@/components/admin/views/AdminFamiliesListView";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function FamiliesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdminFamilies(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminFamiliesListView rows={rows} total={total} pageSize={PAGE_SIZE} state={state} />
  );
}
