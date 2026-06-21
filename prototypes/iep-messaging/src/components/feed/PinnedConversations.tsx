import type { PinnedThread } from "@/lib/feed/types";
import { AudiencePill } from "./AudiencePill";

export function PinnedConversations({ pinned }: { pinned: PinnedThread[] }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white">
      <header className="border-b border-zinc-200 px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
          Active conversations <span className="font-normal normal-case text-zinc-400">(pinned)</span>
        </h2>
      </header>
      <ul className="divide-y divide-zinc-100">
        {pinned.map((t) => (
          <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium text-zinc-900">{t.subject}</span>
            <span className="shrink-0 font-mono text-xs text-zinc-500">
              {t.messageCount} msgs · {t.participantCount} ppl
            </span>
            <AudiencePill tier={t.audience} />
          </li>
        ))}
      </ul>
    </section>
  );
}
