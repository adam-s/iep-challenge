import type { AdminAuditRow } from "@/db/queries/admin-tables/audit";

export function AdminAuditList({ rows }: { rows: AdminAuditRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
        No audit events for this entity yet.
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
          <tr>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">When</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Action</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Actor</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Request ID</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-zinc-100 dark:border-zinc-800">
              <td className="px-3 py-2 tabular-nums text-zinc-600 dark:text-zinc-400">
                {new Date(r.occurredAt).toLocaleString()}
              </td>
              <td className="px-3 py-2 font-mono text-xs">{r.action}</td>
              <td className="px-3 py-2">{r.actorName ?? <span className="text-zinc-400">system</span>}</td>
              <td className="px-3 py-2 font-mono text-[11px] text-zinc-500">
                {r.requestId ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
