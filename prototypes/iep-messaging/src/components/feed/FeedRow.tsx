import type { FeedRow as Row } from "@/lib/feed/types";
import { EventRowBody } from "./EventRowBody";
import { MessagingRowBody } from "./MessagingRowBody";

export function FeedRow({ row }: { row: Row }) {
  return (
    <li className="group relative flex items-stretch gap-3 border-l-2 border-zinc-200 py-3 pl-4 pr-3 hover:border-zinc-400">
      <div className="min-w-0 flex-1">
        {row.kind === "event" ? <EventRowBody row={row} /> : <MessagingRowBody row={row} />}
      </div>
      <div className="flex shrink-0 items-start">
        <button
          type="button"
          className="rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-zinc-500 hover:text-zinc-900"
        >
          {row.verb} →
        </button>
      </div>
    </li>
  );
}
