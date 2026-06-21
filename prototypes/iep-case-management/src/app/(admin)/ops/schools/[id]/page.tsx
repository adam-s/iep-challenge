import { notFound } from "next/navigation";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getAdminSchool } from "@/db/queries/admin-tables/schools";
import { AdminSchoolDetailView } from "@/components/admin/views/AdminSchoolDetailView";

export const dynamic = "force-dynamic";

export default async function SchoolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const school = await getAdminSchool(tenantId, id);
  if (!school) notFound();
  return <AdminSchoolDetailView school={school} />;
}
