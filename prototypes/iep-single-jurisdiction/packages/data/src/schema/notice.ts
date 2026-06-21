import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { iepVersions } from "./iep";
import { users } from "./user";

// Lifted from prototypes/iep-case-management/src/db/schema/operations.ts.
// Tenant column dropped. Foreign keys translated:
//   - persons → users (the monorepo's identity table).
//   - iep_versions reference unchanged.

export const noticeChannelEnum = pgEnum("notice_channel", [
  "email",
  "in_app",
  "portal",
  "sms",
  "paper",
]);

export const noticeStatusEnum = pgEnum("notice_status", [
  "pending",
  "delivered",
  "acknowledged",
  "failed",
]);

export type NoticeStatus = (typeof noticeStatusEnum.enumValues)[number];

// Per-recipient implementation notice, fanned out at IEP finalize.
// Each row tracks one (iep_version × recipient) delivery. The
// responsibilityRef is a free-form string explaining why this
// recipient is on the notice list — e.g. "RESPONSIBLE_FOR
// support:abc", "MUST_BE_INFORMED_OF iep_version" — matching the
// reason text the resolver renders on /ieps/[id]/notify.
export const implementationNotices = pgTable(
  "implementation_notices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    recipientPersonId: uuid("recipient_person_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    responsibilityRef: text("responsibility_ref").notNull(),
    channel: noticeChannelEnum("channel").notNull().default("in_app"),
    status: noticeStatusEnum("status").notNull().default("pending"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    failureReason: text("failure_reason"),
    // Mirror of iep_versions.effectiveAt stamped onto the notice at
    // fan-out time so each implementer sees a fixed "starting [date]"
    // without re-joining the version row.
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    // Per-implementer extract — supports + services this recipient
    // personally owns under the new version. Null on
    // legacy/manual sends; populated by the fan-out path at finalize.
    roleAssignmentSlice: jsonb("role_assignment_slice").$type<{
      supports: Array<{
        obligationId: string;
        label: string;
        frequency: string | null;
        settingScope: string | null;
      }>;
      services: Array<{
        planId: string;
        serviceType: string;
        minutes: number | null;
        frequency: string | null;
        location: string | null;
      }>;
    }>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("implementation_notices_recipient_idx").on(
      table.recipientPersonId,
      table.status,
    ),
    index("implementation_notices_version_idx").on(table.iepVersionId),
  ],
);

export type ImplementationNotice = typeof implementationNotices.$inferSelect;
export type NewImplementationNotice =
  typeof implementationNotices.$inferInsert;
