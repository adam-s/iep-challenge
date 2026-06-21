import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, tenants } from "./identity";
import { meetings } from "./iep";

/**
 * Decisions captured during (or before) an ARD meeting. Each decision can
 * hand off into a PWN with trigger + scope pre-filled. Meeting is nullable
 * because some decisions (e.g. "flag for revision" raised before scheduling)
 * are pre-meeting.
 */
export const ardDecisions = pgTable(
  "ard_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    meetingId: uuid("meeting_id").references(() => meetings.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    narrative: text("narrative").notNull(),
    pwnTriggerEvent: text("pwn_trigger_event"),
    pwnTriggerScope: text("pwn_trigger_scope"),
    decidedAt: timestamp("decided_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    recordedByPersonId: uuid("recorded_by_person_id").references(
      () => persons.id,
    ),
    pwnId: uuid("pwn_id"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [index("ard_decisions_meeting_idx").on(table.meetingId)],
);

/**
 * Amendment-without-meeting (34 CFR §300.324(a)(4) / 19 TAC §89.1050(j)).
 * Each row is one amendment attempt against a finalized IEP. Tracks
 * proposal → signed (committed) OR revoked (parental override → rollback
 * to standard 5-school-day notice path).
 *
 * scopeDiff carries the field-by-field change description; the machine's
 * amendmentScopeAllowed guard inspects this to refuse red-zone fields.
 */
export const ardAmendments = pgTable(
  "ard_amendments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    // The amendment_without_meeting "meeting" row that carries this amendment.
    // (Yes, the no-meeting case still gets a row — it's the document.)
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    proposerPersonId: uuid("proposer_person_id").references(() => persons.id),
    proposedAt: timestamp("proposed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedReason: text("revoked_reason"),
    // Field-level diff that the amendmentScopeAllowed guard inspects.
    // Shape: { fields: Array<{ field: string; from: unknown; to: unknown }> }
    scopeDiff: jsonb("scope_diff")
      .$type<{
        fields: Array<{ field: string; from: unknown; to: unknown }>;
      }>()
      .notNull()
      .default({ fields: [] }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [index("ard_amendments_meeting_idx").on(table.meetingId)],
);
