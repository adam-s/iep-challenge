// Support obligations (accommodations, supplementary aids, modifications,
// support for school personnel, assistive technology).
//
// Shape mirrors prototypes/iep-rights-graph/src/db/schema/iep.ts → support_obligations
// so a future merge resolves cleanly. Three intentional divergences are
// listed here in full so the merge PR has an unambiguous list to reconcile:
//
//   1. displayOrder int (nullable) — assessment-only. The dashboard
//      reorders supports on a student detail page via drag-and-drop.
//      Rights-graph has no equivalent; post-merge rights-graph adopts
//      the column with .nullable() (orders fall back to createdAt).
//   2. createdAt timestamptz — assessment-only. Rights-graph's table omits
//      created_at; assessment carries it for the dashboard's "added on"
//      affordance and as the deterministic fallback ordering.
//   3. updatedAt timestamptz — assessment-only. Rights-graph omits this
//      too; assessment writes it on every PATCH so the dashboard can
//      surface "last edited."
//
// At merge time the cleanest path is to add all three columns to
// rights-graph's support_obligations as nullable additions (no breaking
// change). The shared scripts/check-enum-parity follow-up should also
// diff this struct's column list, not just the enums.
//
// IDEA §300.320(a)(4) requires every IEP to state the special education and
// related services AND the supplementary aids and services. This table is
// the structured surface for both, indexed off the iep_version so a versioned
// IEP carries a versioned support list.

import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { iepVersions } from "./iep";
import { tenants } from "./identity";
import { responsiblePartyKindEnum, supportTypeEnum } from "./enums";

export const supportObligations = pgTable(
  "support_obligations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    supportType: supportTypeEnum("support_type").notNull(),
    description: text("description").notNull(),
    settingScope: text("setting_scope"),
    frequency: text("frequency"),
    conditions: text("conditions"),
    responsiblePartyKind: responsiblePartyKindEnum("responsible_party_kind"),
    responsiblePartyId: uuid("responsible_party_id"),
    displayOrder: integer("display_order"),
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
    index("supports_iep_version_idx").on(table.iepVersionId),
    index("supports_tenant_idx").on(table.tenantId),
  ],
);
