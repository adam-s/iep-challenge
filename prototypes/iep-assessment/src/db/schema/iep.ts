// IEP plan content (ieps, iepVersions, goals).
//
// Shape mirrors prototypes/iep-rights-graph/src/db/schema/iep.ts so a future merge
// resolves cleanly. Two intentional divergences from rights-graph, both in
// the `goals` table, both required so the assessment-capture UI has a typed
// measurement contract:
//
//   1. goals.measurementType (typed enum) added alongside rights-graph's
//      free-text goals.measurementMethod. Rights-graph supplies the prose;
//      this app supplies the structured enum that drives the polymorphic
//      result input. Both columns persist post-merge.
//   2. goals.criterionValue / goals.criterionUnit added so the capture UI
//      can show the goal's quantitative criterion next to the input
//      (IRIS IEP01 p.9: "performance criteria aligned with annual goals").
//      Rights-graph carries criterion only as prose in goals.target.
//   3. goals.domain typed as goalDomainEnum (rights-graph stores it as
//      free text). Drives UI branching and the Texas-export label switch.

import {
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { students, tenants } from "./identity";
import {
  approvalStateEnum,
  goalDomainEnum,
  iepStatusEnum,
  measurementTypeEnum,
  responsiblePartyKindEnum,
} from "./enums";

export const ieps = pgTable(
  "ieps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: iepStatusEnum("status").notNull().default("active"),
    initialEffectiveDate: date("initial_effective_date").notNull(),
    annualReviewDueAt: timestamp("annual_review_due_at", {
      withTimezone: true,
    }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("ieps_student_idx").on(table.studentId)],
);

export const iepVersions = pgTable(
  "iep_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepId: uuid("iep_id")
      .notNull()
      .references(() => ieps.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
    approvalState: approvalStateEnum("approval_state")
      .notNull()
      .default("draft"),
    sourceDocumentId: text("source_document_id"),
    summary: text("summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("iep_versions_iep_idx").on(table.iepId),
    index("iep_versions_effective_idx").on(table.effectiveAt),
  ],
);

// goals: the IEP-goal-as-measured contract. Every interaction.goalId points
// here; the goal's measurementType dictates which result_* fields the
// interaction must populate.
//
// Field provenance (citations are shared with the column-level docs above):
// - statement: "IEP goal" / "Skill measured" — Texas SPED Support headers.
// - baseline: Texas Frequency Recording — "collecting baseline or IEP goal data."
// - target / criterionValue / criterionUnit: IRIS IEP01 p.9 performance
//   criterion requirement.
// - reportingCadence: IDEA §300.320(a)(3) parent-report frequency.
//   IRIS IEP01 p.9: https://iris.peabody.vanderbilt.edu/module/iep01/cresource/q3/p09/
//
// Stage 2 additions: Texas Q&A IEP Measurable Annual Goals (Feb 2025) codifies
// the four critical components of a measurable annual goal — timeframe,
// conditions, observable_behavior, criterion. We add these as discrete
// nullable columns so the Stage 3 goal editor can capture them structurally.
// teks_alignment + essence_statement support academic / STAAR-Alt-2 students.
// https://spedsupport.tea.texas.gov/sites/default/files/2025-02/qa-iep-measurable-annual-goals.pdf
export const goals = pgTable(
  "goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    iepVersionId: uuid("iep_version_id")
      .notNull()
      .references(() => iepVersions.id, { onDelete: "cascade" }),
    domain: goalDomainEnum("domain").notNull(),
    statement: text("statement").notNull(),
    baseline: text("baseline"),
    target: text("target"),
    measurementMethod: text("measurement_method"),
    measurementType: measurementTypeEnum("measurement_type").notNull(),
    criterionValue: numeric("criterion_value"),
    criterionUnit: text("criterion_unit"),
    reportingCadence: text("reporting_cadence"),
    // Texas four critical components (Q&A IEP Goals Feb 2025, §1.2). Nullable
    // until the Stage 3 goal editor lands; seed populates a few examples.
    timeframe: text("timeframe"),
    conditions: text("conditions"),
    observableBehavior: text("observable_behavior"),
    criterion: text("criterion"),
    // STAAR Alternate 2 anchors and TEKS code references (per the Sample Data
    // Collection Tool for Students with Complex Access Needs, Jan 2025).
    teksAlignment: text("teks_alignment").array(),
    essenceStatement: text("essence_statement"),
    ownerKind: responsiblePartyKindEnum("owner_kind"),
    ownerId: uuid("owner_id"),
    // displayOrder: dashboard-driven ordering. Nullable so existing rows
    // sort by createdAt; the M3 reorder DnD writes integers here.
    displayOrder: integer("display_order"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
  },
  (table) => [index("goals_iep_version_idx").on(table.iepVersionId)],
);
