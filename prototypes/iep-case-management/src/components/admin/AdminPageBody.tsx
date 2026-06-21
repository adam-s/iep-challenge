import { cn } from "@/lib/utils";

export function AdminPageBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("px-6 py-6 flex flex-col gap-6", className)}>{children}</div>;
}

export function AdminSectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
      {children}
    </h2>
  );
}

export function AdminInfoCard({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      {title ? (
        <h2 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
      ) : null}
      <div className="text-sm text-zinc-600 dark:text-zinc-300">{children}</div>
    </section>
  );
}

export function AdminEmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
      {children}
    </div>
  );
}

export function AdminKpiGrid({
  children,
  columns = 6,
}: {
  children: React.ReactNode;
  columns?: 3 | 4 | 5 | 6;
}) {
  const cols =
    columns === 3
      ? "sm:grid-cols-3"
      : columns === 4
        ? "sm:grid-cols-2 lg:grid-cols-4"
        : columns === 5
          ? "sm:grid-cols-3 lg:grid-cols-5"
          : "sm:grid-cols-3 lg:grid-cols-6";
  return <div className={cn("grid grid-cols-2 gap-3", cols)}>{children}</div>;
}
