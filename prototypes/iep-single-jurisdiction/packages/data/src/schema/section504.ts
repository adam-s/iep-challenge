import {
  date,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  Section504Accommodation,
  Section504CommitteeMember,
} from "@iep/domain/section504";
import { students } from "./student";
import { users } from "./user";

// §504 plan — parallel-but-distinct from IDEA's IEP. Per 34 CFR
// §104.35–104.36. Storage decisions:
//   • Plans hang off students (not iep_versions) because §504-only
//     students do not have an IEP at all.
//   • The structured fields (handicap basis, major life activity,
//     accommodations, committee, effective + review dates) live in
//     columns so admin tables can index/sort/filter on them; free-form
//     metadata goes in `metadata`.
//   • Dual-eligibility students (IDEA + §504) carry their accommodations
//     on the IEP — this table is for §504-only students. Callers MUST
//     not create rows here for IDEA-eligible students.

export const section504Plans = pgTable(
  "section_504_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    handicapBasis: text("handicap_basis").notNull(),
    majorLifeActivityLimited: text("major_life_activity_limited").notNull(),
    accommodations: jsonb("accommodations")
      .$type<Section504Accommodation[]>()
      .notNull()
      .default([]),
    placementCommittee: jsonb("placement_committee")
      .$type<Section504CommitteeMember[]>()
      .notNull()
      .default([]),
    effectiveAt: date("effective_at").notNull(),
    nextReevaluationDueAt: date("next_reevaluation_due_at"),
    nextAnnualReviewAt: date("next_annual_review_at"),
    coordinatorPersonId: uuid("coordinator_person_id").references(
      () => users.id,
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
    index("section_504_plans_effective_at_idx").on(table.effectiveAt),
    // Belt-and-suspenders on top of the advisory lock in createPlan: at
    // most one §504 plan per student. The schema has no termination
    // column today, so "active" reduces to "any row exists." If/when an
    // amendment flow lands, this index should switch to partial (e.g.
    // WHERE ended_at IS NULL).
    uniqueIndex("section_504_plans_one_per_student").on(table.studentId),
  ],
);

export type Section504Plan = typeof section504Plans.$inferSelect;
export type NewSection504Plan = typeof section504Plans.$inferInsert;
