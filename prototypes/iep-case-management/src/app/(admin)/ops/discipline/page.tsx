import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdminDiscipline } from "@/db/queries/admin-tables/workflow";
import { AdminDisciplineListView } from "@/components/admin/views/AdminWorkflowListViews";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 50;

export default async function DisciplinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdminDiscipline(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminDisciplineListView rows={rows} total={total} pageSize={PAGE_SIZE} state={state} />
  );
}
