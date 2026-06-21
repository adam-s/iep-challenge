import { IepsTable } from "@/components/tables/IepsTable";
import { listActiveIeps } from "@/db/queries/lists";
import { getActiveTenantId } from "@/db/queries/tenant";

export default async function IepsIndex() {
  const tenantId = await getActiveTenantId();
  const rows = await listActiveIeps(tenantId);
  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">IEP versions</h2>
        <p className="text-sm text-muted-foreground">
          Newest active first. Click through to inspect plan content and
          recipient resolution.
        </p>
      </div>
      <IepsTable rows={rows} />
    </main>
  );
}
