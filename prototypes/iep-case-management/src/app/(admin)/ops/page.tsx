import { getActiveTenantId } from "@/db/queries/tenant";
import { getAdminOpsOverview } from "@/db/queries/admin-tables/overview";
import { AdminOpsHomeView } from "@/components/admin/views/AdminOpsHomeView";

export const dynamic = "force-dynamic";

export default async function AdminOpsHomePage() {
  const tenantId = await getActiveTenantId();
  const overview = await getAdminOpsOverview(tenantId);
  return <AdminOpsHomeView overview={overview} />;
}
