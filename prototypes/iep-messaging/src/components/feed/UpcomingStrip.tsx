import type { UpcomingItem } from "@/lib/feed/types";
import { cn } from "@/lib/cn";
import { CountdownChip } from "./CountdownChip";

export function UpcomingStrip({ items }: { items: UpcomingItem[] }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white">
      <header className="border-b border-zinc-200 px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
          Upcoming · this week
        </h2>
      </header>
      <ul className="divide-y divide-zinc-100">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn(
              "flex items-center gap-3 px-4 py-2 text-sm",
              item.schoolDaysOut <= 1 && "bg-red-50/40",
              item.schoolDaysOut >= 5 && "text-zinc-500",
            )}
          >
            <span className="w-12 shrink-0 font-mono text-xs uppercase tracking-wider text-zinc-500">
              {item.weekday} {item.dateLabel}
            </span>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium text-zinc-900">{item.title}</span>
              <span className="text-zinc-500"> · </span>
              <span className="text-zinc-700">{item.student.displayName}</span>
            </span>
            <CountdownChip schoolDaysOut={item.schoolDaysOut} />
          </li>
        ))}
      </ul>
    </section>
  );
}
