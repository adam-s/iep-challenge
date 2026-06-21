import { notFound } from "next/navigation";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getAdminFamily } from "@/db/queries/admin-tables/families";
import { AdminFamilyDetailView } from "@/components/admin/views/AdminFamilyDetailView";

export const dynamic = "force-dynamic";

export default async function FamilyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const family = await getAdminFamily(tenantId, id);
  if (!family) notFound();
  return <AdminFamilyDetailView family={family} />;
}
