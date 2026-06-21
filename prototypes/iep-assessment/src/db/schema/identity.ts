// Identity tables (tenants, persons, students).
//
// Copied verbatim from prototypes/iep-rights-graph/src/db/schema/identity.ts so the
// future merge of the two apps collapses to a single canonical entity per
// concept. Rights-graph carries additional identity tables (orgUnits, sections,
// section_enrollments, student_groups, group_memberships, student_guardians,
// role_assignments, user_accounts) — they are intentionally not pulled into
// v0 of this app, but the columns shared here MUST remain shape-compatible.
//
// Published-source field mappings:
// - persons.displayName, students.legalName, students.preferredName: "Student"
//   header on every Texas SPED Support data-collection sheet (Feb 2025) and
//   every PBIS FACTS Part A. ECTA COS Form labels them "Child Identifier" /
//   "Last Name, First Name, and Middle Name."
// - persons (used as the providerId in interactions): "Observer" / "Teacher" /
//   "Provider" depending on Texas template; CMS SBS Federal Documentation
//   Requirements specifies "Rendering provider with credentials/NPI."
//   https://www.medicaid.gov/resources-for-states/downloads/sbs-fed-doc-reqs.pdf

import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { eligibilityCategoryEnum, personStatusEnum } from "./enums";

export const tenants = pgTable("tenants", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const persons = pgTable(
  "persons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    legalName: text("legal_name"),
    email: text("email"),
    phone: text("phone"),
    preferredLanguage: text("preferred_language").notNull().default("en"),
    status: personStatusEnum("status").notNull().default("active"),
    externalIds: jsonb("external_ids")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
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
    index("persons_tenant_idx").on(table.tenantId),
    index("persons_email_idx").on(table.email),
  ],
);

export const students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    legalName: text("legal_name").notNull(),
    preferredName: text("preferred_name"),
    dob: date("dob"),
    gradeLevel: text("grade_level"),
    status: text("status").notNull().default("active"),
    // Texas eligibility-condition labels (Stage 2 addition; see
    // eligibilityCategoryEnum). Array because Texas allows multiple
    // eligibility conditions (e.g., SLD + Speech Impairment, Autism +
    // Intellectual Disability). Empty array = no determined eligibility.
    // Column name stays singular (eligibility_category) for migration
    // simplicity — the array semantics live in the type modifier.
    eligibilityCategories: eligibilityCategoryEnum("eligibility_category")
      .array()
      .notNull()
      .default(sql`ARRAY[]::eligibility_category[]`),
    // "Emergent bilingual" is Texas's mandated replacement for "English learner"
    // (Texas Education Code 29 Subch. B, Sept 2021).
    isEmergentBilingual: boolean("is_emergent_bilingual")
      .notNull()
      .default(false),
    externalIds: jsonb("external_ids")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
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
  (table) => [index("students_tenant_idx").on(table.tenantId)],
);
