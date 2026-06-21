import {
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { PWN_DELIVERY_CHANNELS } from "@iep/domain/pwn";
import { students } from "./student";
import { users } from "./user";

// Lifted from prototypes/iep-case-management/src/db/schema/communications.ts.
// Prior Written Notice — the legal-side parent notification mandated
// by 34 CFR §300.503(b). Seven required fields enforced at draft-time
// by the generator pipeline (not yet lifted). Texas-specific
// parent-language column kept since OBL-021 requires Spanish-mandatory
// translation.
//
// Tenant scoping dropped; persons → users.

export const pwnTriggerEnum = pgEnum("pwn_trigger", [
  "propose_initiate",
  "propose_change",
  "refuse_initiate",
  "refuse_change",
]);

export const pwnScopeEnum = pgEnum("pwn_scope", [
  "identification",
  "evaluation",
  "placement",
  "fape_provision",
]);

export const pwnStatusEnum = pgEnum("pwn_status", [
  "drafted",
  "delivered",
  "acknowledged",
  "unacknowledged_after_window",
]);

export type PwnStatus = (typeof pwnStatusEnum.enumValues)[number];

// Per decision-0004 + 34 CFR §300.503: PWN delivery is one of four
// channels — physical mail, email, family portal, or in-person handoff.
// Distinct from the broader notice_channel enum (which includes SMS
// and generic in-app) because the legal regime around PWN is stricter:
// each channel has different acknowledgement semantics and (for Spanish)
// translation routing.
//
// The canonical list lives in @iep/domain/pwn (the legal source of
// truth for PWN); the schema imports it so the Postgres enum, the
// state-machine guards, and the UI label maps cannot drift apart.
export const pwnDeliveryChannelEnum = pgEnum(
  "pwn_delivery_channel",
  PWN_DELIVERY_CHANNELS,
);

export type PwnDeliveryChannel = (typeof PWN_DELIVERY_CHANNELS)[number];

export const priorWrittenNotices = pgTable(
  "prior_written_notices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    triggerEvent: pwnTriggerEnum("trigger_event").notNull(),
    triggerScope: pwnScopeEnum("trigger_scope").notNull(),
    status: pwnStatusEnum("status").notNull().default("drafted"),
    // The 7 required fields per §300.503(b).
    actionDescription: text("action_description"),
    rationale: text("rationale"),
    evaluationBasis: jsonb("evaluation_basis")
      .$type<Array<{ kind: string; reference: string; reviewedAt?: string }>>()
      .notNull()
      .default([]),
    proceduralSafeguardsStatement: text("procedural_safeguards_statement"),
    parentAssistanceSources: text("parent_assistance_sources"),
    optionsConsidered: jsonb("options_considered")
      .$type<Array<{ option: string; reasonRejected: string }>>()
      .notNull()
      .default([]),
    otherRelevantFactors: text("other_relevant_factors"),
    // Texas-specific: parent-language routing (OBL-021 Spanish-mandatory).
    parentLanguage: text("parent_language").notNull().default("en"),
    translatedAt: timestamp("translated_at", { withTimezone: true }),
    // Delivery audit.
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    deliveryChannel: pwnDeliveryChannelEnum("delivery_channel"),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    // When the proposed action takes effect (after PWN delivery).
    proposedEffectiveDate: date("proposed_effective_date"),
    draftedByPersonId: uuid("drafted_by_person_id").references(() => users.id),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("pwn_student_idx").on(table.studentId),
    index("pwn_status_idx").on(table.status),
  ],
);

export type PriorWrittenNotice = typeof priorWrittenNotices.$inferSelect;
export type NewPriorWrittenNotice = typeof priorWrittenNotices.$inferInsert;
