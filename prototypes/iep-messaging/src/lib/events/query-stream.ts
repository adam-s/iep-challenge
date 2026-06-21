import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db/client";
import { domainEvents } from "@/db/schema";
import type { ActivityEntry } from "@/lib/feed/types";

// Tail recent narrated events scoped to the persona's visible students.
// Phase B uses an explicit `studentIds` allowlist; phase C will derive it
// through @waypoint/iep-rights-graph's deriveVisibility().
export async function queryRecentActivity(opts: {
  tenantId: string;
  studentIds: string[];
  limit?: number;
}): Promise<ActivityEntry[]> {
  if (opts.studentIds.length === 0) return [];
  const db = getDb();
  const rows = await db
    .select({
      id: domainEvents.id,
      ts: domainEvents.ts,
      narration: domainEvents.narration,
      verb: domainEvents.verb,
    })
    .from(domainEvents)
    .where(
      and(
        eq(domainEvents.tenantId, opts.tenantId),
        inArray(domainEvents.studentId, opts.studentIds),
        // Don't surface our own audit chatter in the activity stream — those
        // exist only as the LEI-access ledger, not as user-relevant facts.
        ne(domainEvents.verb, "feed.impression"),
      ),
    )
    .orderBy(desc(domainEvents.ts))
    .limit(opts.limit ?? 10);

  return rows
    .filter((r) => r.narration)
    .map((r) => ({
      id: r.id,
      verbLine: r.narration as string,
      ago: formatAgo(r.ts),
    }));
}

function formatAgo(ts: Date): string {
  const diffMs = Date.now() - new Date(ts).getTime();
  const min = Math.floor(diffMs / 60_000);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day === 1) return "yesterday";
  if (day < 7) return `${day}d ago`;
  return `${Math.floor(day / 7)}w ago`;
}
