import {
  date,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { persons, students, tenants } from "./identity";

/**
 * ADR-0006: Section 504 plans — distinct from IEPs.
 *
 * For 504-only students per 34 CFR §104.35. Lighter form than IEP:
 * no goal structure required; accommodation-focused.
 *
 * Dual students (IDEA-eligible + §504) carry accommodations in their IEP,
 * not in a separate §504 plan record. This table is for `section_504`
 * eligibility-type only.
 */
export const section504Plans = pgTable(
  "section_504_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    // §104.3 — "handicapped person" basis (informal vs IDEA's 13 categories)
    handicapBasis: text("handicap_basis").notNull(),
    // §104.3 — major life activity substantially limited
    majorLifeActivityLimited: text("major_life_activity_limited").notNull(),
    // §504 accommodations (list — lighter than IEP supportObligations)
    accommodations: jsonb("accommodations")
      .$type<Array<{
        description: string;
        setting?: string;
        frequency?: string;
        responsiblePartyId?: string;
      }>>()
      .notNull()
      .default([]),
    // §104.35(c) — placement decision made by a group
    placementCommittee: jsonb("placement_committee")
      .$type<Array<{ personId: string; role?: string }>>()
      .notNull()
      .default([]),
    effectiveAt: date("effective_at").notNull(),
    // §104.35(d) periodic reevaluation; default 3 years per district convention
    nextReevaluationDueAt: date("next_reevaluation_due_at"),
    // District-conventional annual review (OBL-067; not federally required)
    nextAnnualReviewAt: date("next_annual_review_at"),
    coordinatorPersonId: uuid("coordinator_person_id").references(
      () => persons.id,
    ),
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
    index("section_504_plans_student_idx").on(table.studentId),
    index("section_504_plans_tenant_idx").on(table.tenantId),
  ],
);
