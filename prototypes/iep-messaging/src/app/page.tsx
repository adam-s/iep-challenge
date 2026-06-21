import { buildHomeFeed, groupByBucket } from "@/lib/feed/build-feed";
import { BucketHeader } from "@/components/feed/BucketHeader";
import { FeedRow } from "@/components/feed/FeedRow";
import { UpcomingStrip } from "@/components/feed/UpcomingStrip";
import { RecentActivity } from "@/components/feed/RecentActivity";
import { PinnedConversations } from "@/components/feed/PinnedConversations";

type SearchParams = Promise<{ mode?: string }>;

export default async function HomePage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const params = (await searchParams) ?? {};
  const mode =
    params.mode === "stress" || params.mode === "empty" ? params.mode : "default";
  const feed = await buildHomeFeed(mode);
  const buckets = groupByBucket(feed.actionNeeded);
  const allCaughtUp = feed.actionNeeded.length === 0;

  return (
    <div className="mx-auto max-w-4xl px-6 py-6">
      {/* Header */}
      <header className="mb-6 flex items-baseline justify-between gap-4 border-b border-zinc-200 pb-3">
        <h1 className="text-xl font-semibold text-zinc-900">Messages</h1>
        <div className="text-sm text-zinc-600">
          {feed.persona.displayName}{" "}
          <span className="text-zinc-400">·</span>{" "}
          <span className="font-mono text-xs uppercase tracking-wider text-zinc-500">
            {feed.persona.shortLabel}
          </span>
        </div>
      </header>

      {/* Tabs */}
      <nav className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <TabPill label="Action Needed" count={feed.counts.actionNeeded} active />
        <TabPill label="Subscribed" count={feed.counts.subscribed} />
        <TabPill label="Mentions" count={feed.counts.mentions} />
        <TabPill label="All" />
      </nav>

      {/* Upcoming strip */}
      <div className="mb-5">
        <UpcomingStrip items={feed.upcomingThisWeek} />
      </div>

      {/* Action Needed buckets */}
      <section className="mb-6 rounded-lg border border-zinc-200 bg-white">
        <header className="flex items-baseline justify-between border-b border-zinc-200 px-4 py-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
            Action Needed
          </h2>
          <span className="font-mono text-xs text-zinc-500">
            {feed.actionNeeded.length} items
          </span>
        </header>
        {allCaughtUp ? (
          <div className="px-4 py-8 text-center text-sm text-zinc-500">
            ☑ You&apos;re all caught up on action items.
          </div>
        ) : (
          <div className="px-2 py-2">
            {buckets.map(({ bucket, rows }) => (
              <div key={bucket} className="mb-2 last:mb-0">
                <div className="px-2 pb-1 pt-2">
                  <BucketHeader bucket={bucket} />
                </div>
                <ul className="space-y-0">
                  {rows.map((row) => (
                    <FeedRow
                      key={row.kind === "event" ? row.eventId : row.threadId}
                      row={row}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent activity + Pinned conversations */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <RecentActivity entries={feed.recentActivity} />
        <PinnedConversations pinned={feed.pinned} />
      </div>

      {/* Foot — phase posture */}
      <footer className="mt-8 border-t border-zinc-200 pt-3 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
        phase B · live postgres · append-only events · §99.32(d) audit hook active
      </footer>
    </div>
  );
}

function TabPill({
  label,
  count,
  active,
}: {
  label: string;
  count?: number;
  active?: boolean;
}) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5",
        active ? "text-zinc-900" : "text-zinc-500",
      ].join(" ")}
    >
      <span aria-hidden>{active ? "◉" : "○"}</span>
      <span className={active ? "font-medium" : ""}>{label}</span>
      {count != null && (
        <span className="font-mono text-xs text-zinc-400">({count})</span>
      )}
    </span>
  );
}
