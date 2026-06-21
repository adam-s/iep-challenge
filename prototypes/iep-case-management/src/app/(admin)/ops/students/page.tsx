import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdminStudents } from "@/db/queries/admin-tables/students";
import { AdminStudentsListView } from "@/components/admin/views/AdminStudentsListView";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdminStudents(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminStudentsListView
      rows={rows}
      total={total}
      pageSize={PAGE_SIZE}
      state={state}
    />
  );
}
