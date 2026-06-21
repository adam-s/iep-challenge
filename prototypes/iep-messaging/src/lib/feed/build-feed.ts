import { inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { students } from "@/db/schema";
import type { FeedRow, HomeFeed, UpcomingItem } from "./types";
import { BUCKET_ORDER } from "./buckets";
import { getMockHomeFeed, type FeedMode } from "./fixtures";
import { loadActingPersona } from "./load-persona";
import { queryRecentActivity } from "@/lib/events/query-stream";
import {
  queryAwaitingAcknowledgement,
  querySignaturesRequested,
  queryUpcomingDeadlines,
} from "@/lib/events/query-action-rows";
import {
  queryActionMessagingRows,
  queryPinnedThreads,
} from "@/lib/messaging/query-threads";
import { appendEvent } from "@/lib/events/append";

// Tries the live DB first; falls back to fixtures if the DB is empty or
// unreachable. Empty mode and stress mode stay on fixtures — they're
// testability hooks, not real data.
export async function buildHomeFeed(mode: FeedMode = "default"): Promise<HomeFeed> {
  if (mode !== "default") return rankWithFallback(getMockHomeFeed(mode));

  try {
    const loaded = await loadActingPersona();
    if (!loaded) return rankWithFallback(getMockHomeFeed("default"));
    const { tenantId, persona } = loaded;

    const studentIds = await db_listStudentIds(tenantId);

    const [sigs, acks, msgs, upcoming, activity, pinned] = await Promise.all([
      querySignaturesRequested({ tenantId, reviewerPersonId: persona.id }),
      queryAwaitingAcknowledgement({ tenantId, authoredByPersonId: persona.id }),
      queryActionMessagingRows({
        tenantId,
        personaId: persona.id,
        personaShortName: persona.displayName,
      }),
      queryUpcomingDeadlines({ tenantId, ownerPersonId: persona.id }),
      queryRecentActivity({ tenantId, studentIds, limit: 8 }),
      queryPinnedThreads({ tenantId, personaId: persona.id, limit: 3 }),
    ]);

    const actionNeeded: FeedRow[] = rankActionNeeded([...sigs, ...acks, ...msgs]);

    // Audit hook (§99.32(d) LEI access trail). One impression event per
    // surfaced row. Fire-and-forget — render doesn't depend on it.
    void recordFeedImpressions({ tenantId, personaId: persona.id, rows: actionNeeded });

    return {
      persona,
      counts: {
        actionNeeded: actionNeeded.length,
        subscribed: pinned.length,
        mentions: actionNeeded.filter((r) => r.kind === "messaging" && r.bucket === "mentioned").length,
      },
      upcomingThisWeek: upcoming as UpcomingItem[],
      actionNeeded,
      recentActivity: activity,
      pinned,
    };
  } catch (err) {
    // DB unreachable, no migrations, no seed — fall back to fixtures so the
    // visual prototype keeps working. The snapshot script enforces real-DB
    // behavior by failing if the page contains the phase-A footer.
    console.warn("[iep-messaging] DB unavailable, using fixtures:", (err as Error).message);
    return rankWithFallback(getMockHomeFeed("default"));
  }
}

function rankWithFallback(feed: HomeFeed): HomeFeed {
  return {
    ...feed,
    actionNeeded: rankActionNeeded(feed.actionNeeded),
  };
}

function rankActionNeeded(rows: FeedRow[]): FeedRow[] {
  const order = new Map(BUCKET_ORDER.map((b, i) => [b, i] as const));
  return [...rows].sort((a, b) => {
    const ai = order.get(a.bucket) ?? 99;
    const bi = order.get(b.bucket) ?? 99;
    if (ai !== bi) return ai - bi;
    return 0;
  });
}

export function groupByBucket(rows: FeedRow[]): Array<{ bucket: string; rows: FeedRow[] }> {
  const groups = new Map<string, FeedRow[]>();
  for (const row of rows) {
    const list = groups.get(row.bucket) ?? [];
    list.push(row);
    groups.set(row.bucket, list);
  }
  const ordered: Array<{ bucket: string; rows: FeedRow[] }> = [];
  for (const bucket of BUCKET_ORDER) {
    const rs = groups.get(bucket);
    if (rs && rs.length > 0) ordered.push({ bucket, rows: rs });
  }
  return ordered;
}

async function db_listStudentIds(tenantId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ id: students.id })
    .from(students)
    .where(inArray(students.tenantId, [tenantId]));
  return rows.map((r) => r.id);
}

async function recordFeedImpressions(opts: {
  tenantId: string;
  personaId: string;
  rows: FeedRow[];
}) {
  for (const r of opts.rows) {
    await appendEvent({
      tenantId: opts.tenantId,
      actorPersonId: opts.personaId,
      verb: "feed.impression",
      subjectKind: "feed_row",
      subjectId: null,
      studentId: r.student.id,
      narration: null, // not surfaced in activity stream
      privacyTier: "district_internal",
      payload: {
        bucket: r.bucket,
        rowKind: r.kind,
        rowRef: r.kind === "event" ? r.eventId : r.threadId,
      },
    }).catch(() => {
      // The audit log is best-effort in the prototype — never block the render.
    });
  }
}
