import { getActiveTenantId } from "@/db/queries/tenant";
import { listAdmin504 } from "@/db/queries/admin-tables/compliance";
import { AdminSection504ListView } from "@/components/admin/views/AdminComplianceListViews";
import { parseAdminTableState } from "@/components/admin/AdminDataTable";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 50;

export default async function Section504Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const state = parseAdminTableState(sp);
  const tenantId = await getActiveTenantId();
  const { rows, total } = await listAdmin504(tenantId, {
    page: state.page,
    pageSize: PAGE_SIZE,
    sort: state.sort,
    dir: state.dir,
    q: state.q,
  });
  return (
    <AdminSection504ListView rows={rows} total={total} pageSize={PAGE_SIZE} state={state} />
  );
}
