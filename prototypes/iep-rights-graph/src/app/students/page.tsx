import { StudentsTable } from "@/components/tables/StudentsTable";
import { listStudents } from "@/db/queries/lists";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";

export default async function StudentsPage() {
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const rows = await listStudents(tenantId, persona);

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">Students</h2>
        <p className="text-sm text-muted-foreground">
          Filtered to what {persona.displayName} (
          {persona.kind.replace("_", " ")}) may see.
        </p>
      </div>
      <StudentsTable rows={rows} />
    </main>
  );
}
