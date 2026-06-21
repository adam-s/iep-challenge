import { Skeleton } from "@/components/ui/skeleton";

export default function StaffLoading() {
  return (
    <div className="mx-auto w-full max-w-[80rem] px-6 py-6">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-6 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="relative h-[5.5rem] overflow-hidden rounded-lg border border-border-hairline bg-bg-surface px-4 py-3"
          >
            <Skeleton className="absolute left-0 top-0 h-full w-[3px] rounded-none" />
            <Skeleton className="mb-2 h-5 w-3/4" />
            <Skeleton className="mb-3 h-3 w-1/2" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="relative flex items-center gap-4 border-b border-border-hairline px-4 py-3 last:border-b-0"
          >
            <Skeleton className="size-2 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-32" />
            <div className="flex-1" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
