import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { persons, roleAssignments, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { AdminRightsInspectorView } from "@/components/admin/views/AdminRightsInspectorView";

export const dynamic = "force-dynamic";

export default async function RightsInspectorPage() {
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [recentStudents, recentStaff] = await Promise.all([
    db
      .select({
        id: students.id,
        legalName: students.legalName,
        preferredName: students.preferredName,
      })
      .from(students)
      .where(eq(students.tenantId, tenantId))
      .orderBy(desc(students.updatedAt))
      .limit(12),
    db
      .selectDistinctOn([persons.id], {
        id: persons.id,
        displayName: persons.displayName,
      })
      .from(persons)
      .innerJoin(roleAssignments, eq(roleAssignments.personId, persons.id))
      .where(eq(persons.tenantId, tenantId))
      .limit(12),
  ]);
  return (
    <AdminRightsInspectorView
      recentStudents={recentStudents}
      recentStaff={recentStaff}
    />
  );
}
