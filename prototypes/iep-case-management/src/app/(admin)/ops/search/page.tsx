import { getActiveTenantId } from "@/db/queries/tenant";
import { adminGlobalSearch } from "@/db/queries/admin-tables/global-search";
import { AdminSearchResultsView } from "@/components/admin/views/AdminSearchResultsView";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const qRaw = sp.q;
  const q = (Array.isArray(qRaw) ? qRaw[0] : qRaw) ?? "";
  const tenantId = await getActiveTenantId();
  const hits = q ? await adminGlobalSearch(tenantId, q) : [];
  return <AdminSearchResultsView q={q} hits={hits} />;
}
