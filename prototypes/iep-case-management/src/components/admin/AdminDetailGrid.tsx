import { cn } from "@/lib/utils";

export type AdminDetailRow = {
  label: string;
  value: React.ReactNode;
  hint?: string;
  span?: 1 | 2 | 3;
};

export function AdminDetailGrid({
  rows,
  columns = 3,
  className,
}: {
  rows: AdminDetailRow[];
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  const grid =
    columns === 2 ? "sm:grid-cols-2" : columns === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3";
  return (
    <dl className={cn("grid grid-cols-1 gap-4", grid, className)}>
      {rows.map((r, i) => (
        <div
          key={`${r.label}-${i}`}
          className={cn(
            "rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900",
            r.span === 2 && "sm:col-span-2",
            r.span === 3 && "sm:col-span-2 lg:col-span-3",
          )}
        >
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{r.label}</dt>
          <dd className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">{r.value || <span className="text-zinc-400">—</span>}</dd>
          {r.hint ? <p className="mt-1 text-xs text-zinc-500">{r.hint}</p> : null}
        </div>
      ))}
    </dl>
  );
}
