import type { ActivityEntry } from "@/lib/feed/types";

export function RecentActivity({ entries }: { entries: ActivityEntry[] }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white">
      <header className="border-b border-zinc-200 px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
          Recent activity on your panel
        </h2>
      </header>
      <ul className="divide-y divide-zinc-100">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center gap-3 px-4 py-2 text-sm">
            <span className="text-zinc-400">·</span>
            <span className="min-w-0 flex-1 truncate text-zinc-700">{e.verbLine}</span>
            <span className="shrink-0 font-mono text-xs text-zinc-500">{e.ago}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
