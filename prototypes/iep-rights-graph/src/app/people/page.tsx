import { PeopleTable } from "@/components/tables/PeopleTable";
import { listPeople } from "@/db/queries/lists";
import { getActiveTenantId } from "@/db/queries/tenant";

export default async function PeoplePage() {
  const tenantId = await getActiveTenantId();
  const rows = await listPeople(tenantId);
  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">People</h2>
        <p className="text-sm text-muted-foreground">
          Staff and guardians in the tenant.
        </p>
      </div>
      <PeopleTable rows={rows} />
    </main>
  );
}
