import { getDb } from "@/db/client";
import { domainEvents } from "@/db/schema";

// The single sanctioned write path into domain_events. Application code MUST
// route through here so we keep one chokepoint for narration shape, payload
// schema, and the §99.32(d) school-officials-with-LEI access trail.
//
// The DB blocks UPDATE / DELETE on this table via 0001_append_only_events.sql,
// but routing all writes through here also means a single place to add a
// future Kafka mirror, OpenTelemetry span, or off-host replication hook.

export type AppendEventInput = {
  tenantId: string;
  ts?: Date;
  actorPersonId?: string | null;
  verb: string;
  subjectKind:
    | "student"
    | "iep_version"
    | "communication_thread"
    | "notice"
    | "signature_request"
    | "meeting"
    | "feed_row";
  subjectId?: string | null;
  studentId?: string | null;
  narration?: string | null;
  privacyTier?:
    | "policy_public"
    | "district_internal"
    | "student_restricted"
    | "family_visible"
    | "formal_record";
  payload?: Record<string, unknown>;
};

export async function appendEvent(input: AppendEventInput) {
  const db = getDb();
  const [row] = await db
    .insert(domainEvents)
    .values({
      tenantId: input.tenantId,
      ts: input.ts ?? new Date(),
      actorPersonId: input.actorPersonId ?? null,
      verb: input.verb,
      subjectKind: input.subjectKind,
      subjectId: input.subjectId ?? null,
      studentId: input.studentId ?? null,
      narration: input.narration ?? null,
      privacyTier: input.privacyTier ?? "district_internal",
      payload: input.payload ?? {},
    })
    .returning();
  return row;
}
