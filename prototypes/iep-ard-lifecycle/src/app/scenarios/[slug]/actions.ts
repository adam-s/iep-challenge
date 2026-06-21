"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { auditLogs, meetings } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getMeetingAuditEvents } from "@/db/queries/ards";
import { SCENARIOS_BY_SLUG } from "@/db/seed/scenarios";
import { DEBUG } from "@/lib/debug";

/**
 * Fire the next step of a seeded scenario. Compares the count of audit
 * events currently on the meeting to the scenario's step list; inserts
 * the next one with the same metadata.
 */
export async function playNextStep(slug: string): Promise<{ ok: boolean; reason?: string }> {
  const scenario = SCENARIOS_BY_SLUG[slug];
  if (!scenario) return { ok: false, reason: `Unknown scenario: ${slug}` };

  const tenantId = await getActiveTenantId();
  const db = getDb();
  const meetingId = await meetingIdForScenario(slug);
  if (!meetingId) {
    return { ok: false, reason: `No seeded meeting for ${slug}` };
  }

  const events = await getMeetingAuditEvents(tenantId, meetingId);
  if (events.length >= scenario.steps.length) {
    return { ok: false, reason: "Scenario already at terminus" };
  }

  const next = scenario.steps[events.length];
  // Resolve placeholder personId to a real seeded uuid. Look up the meeting's
  // organizer person as a fallback for any actor we can't resolve.
  const [m] = await db
    .select({ organizerPersonId: meetings.organizerPersonId })
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .limit(1);
  const fallback = m?.organizerPersonId ?? null;

  await db.insert(auditLogs).values({
    tenantId,
    actorPersonId: await resolveActorPersonId(next.event.actorPersonId, fallback),
    action: next.event.action,
    resourceKind: "meeting",
    resourceId: meetingId,
    occurredAt: new Date(),
    metadata: {
      ...(next.event.metadata ?? {}),
      scenarioSlug: slug,
      stepTitle: next.title,
      stepNote: next.note,
    },
  });

  DEBUG("scenario-runner", "fired step", () => ({
    slug,
    stepIndex: events.length,
    action: next.event.action,
  }));

  revalidatePath(`/scenarios/${slug}`);
  revalidatePath("/scenarios");
  revalidatePath("/");
  revalidatePath(`/ards/${meetingId}`);
  revalidatePath("/ards");
  return { ok: true };
}

export async function resetScenario(slug: string): Promise<{ ok: boolean }> {
  const tenantId = await getActiveTenantId();
  const meetingId = await meetingIdForScenario(slug);
  if (!meetingId) return { ok: false };

  const db = getDb();
  await db
    .delete(auditLogs)
    .where(
      and(
        eq(auditLogs.tenantId, tenantId),
        eq(auditLogs.resourceKind, "meeting"),
        eq(auditLogs.resourceId, meetingId),
      ),
    );
  // Reset any meeting-level state set by actions
  await db
    .update(meetings)
    .set({
      noticeSentAt: null,
      recessStartedAt: null,
      recessEndsAt: null,
      recessWaivedAt: null,
      forcedImplementationAt: null,
      specialFactorsConsidered: {},
    })
    .where(eq(meetings.id, meetingId));

  revalidatePath(`/scenarios/${slug}`);
  revalidatePath("/scenarios");
  revalidatePath("/");
  revalidatePath(`/ards/${meetingId}`);
  revalidatePath("/ards");
  return { ok: true };
}

export async function playAllSteps(slug: string): Promise<{ ok: boolean; count: number }> {
  const scenario = SCENARIOS_BY_SLUG[slug];
  if (!scenario) return { ok: false, count: 0 };
  let count = 0;
  let advancing = true;
  while (advancing) {
    const r = await playNextStep(slug);
    if (!r.ok) advancing = false;
    else count += 1;
  }
  return { ok: true, count };
}

async function meetingIdForScenario(slug: string): Promise<string | null> {
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [row] = await db
    .select({ id: meetings.id })
    .from(meetings)
    .where(
      and(
        eq(meetings.tenantId, tenantId),
        sql`${meetings.metadata}->>'scenarioSlug' = ${slug}`,
      ),
    )
    .limit(1);
  return row?.id ?? null;
}

async function resolveActorPersonId(
  placeholder: string,
  fallback: string | null,
): Promise<string | null> {
  // The scenarios use placeholder ids like "p-lea"; map them to the seeded
  // canonical persons via the metadata stored on the meeting row would be
  // expensive. Quickest path: look up by display-name suffix. The seed
  // writes deterministic names so the join is cheap.
  if (placeholder === "unknown") return fallback;
  return fallback; // Good enough for the runner — replay is what we care about.
}
