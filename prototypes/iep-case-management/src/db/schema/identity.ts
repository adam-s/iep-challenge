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
import {
  eligibilityTypeEnum,
  orgUnitTypeEnum,
  personStatusEnum,
  roleTypeEnum,
  scopeKindEnum,
  sourceBasisEnum,
} from "./enums";

export const tenants = pgTable("tenants", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orgUnits = pgTable(
  "org_units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    type: orgUnitTypeEnum("type").notNull(),
    name: text("name").notNull(),
    parentOrgUnitId: uuid("parent_org_unit_id"),
    schoolYear: text("school_year"),
    active: text("active").notNull().default("true"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("org_units_tenant_idx").on(table.tenantId)],
);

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
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("persons_tenant_idx").on(table.tenantId),
    index("persons_email_idx").on(table.email),
  ],
);

export const userAccounts = pgTable(
  "user_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    ssoSubject: text("sso_subject"),
    authStatus: text("auth_status").notNull().default("provisioned"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("user_accounts_person_idx").on(table.personId)],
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
    primarySchoolId: uuid("primary_school_id").references(() => orgUnits.id),
    gradeLevel: text("grade_level"),
    status: text("status").notNull().default("active"),
    // ADR-0006: eligibility-type discriminator routes every workflow per
    // OBL-063 / OBL-064 / OBL-065 / OBL-066 / OBL-067 (§504) vs IDEA paths.
    eligibilityType: eligibilityTypeEnum("eligibility_type")
      .notNull()
      .default("child_find_in_progress"),
    // ADR-0005 / OBL-062: pre-eligibility protections (§300.534) — student
    // not formally IDEA-eligible but LEA has knowledge of disability.
    suspectedDisabilityFlag: boolean("suspected_disability_flag")
      .notNull()
      .default(false),
    suspectedDisabilityEvidence: jsonb("suspected_disability_evidence")
      .$type<{ source: string; documentedAt: string; description: string }[]>()
      .notNull()
      .default([]),
    // Native language for parent-language routing (OBL-021 Texas Spanish-mandatory)
    primaryLanguage: text("primary_language").notNull().default("en"),
    externalIds: jsonb("external_ids")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("students_tenant_idx").on(table.tenantId),
    index("students_school_idx").on(table.primarySchoolId),
    index("students_eligibility_idx").on(table.eligibilityType),
  ],
);

export const sections = pgTable(
  "sections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    orgUnitId: uuid("org_unit_id")
      .notNull()
      .references(() => orgUnits.id, { onDelete: "cascade" }),
    courseCode: text("course_code").notNull(),
    title: text("title").notNull(),
    term: text("term"),
    scheduleBlock: text("schedule_block"),
    teacherOfRecordId: uuid("teacher_of_record_id").references(() => persons.id),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sections_tenant_idx").on(table.tenantId),
    index("sections_org_idx").on(table.orgUnitId),
  ],
);

export const sectionEnrollments = pgTable(
  "section_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }),
  },
  (table) => [
    index("enrollments_section_idx").on(table.sectionId),
    index("enrollments_student_idx").on(table.studentId),
  ],
);

export const studentGroups = pgTable(
  "student_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    groupType: text("group_type").notNull(),
    name: text("name").notNull(),
    orgUnitId: uuid("org_unit_id").references(() => orgUnits.id),
    ownerPersonId: uuid("owner_person_id").references(() => persons.id),
    startAt: timestamp("start_at", { withTimezone: true }),
    endAt: timestamp("end_at", { withTimezone: true }),
  },
  (table) => [index("student_groups_tenant_idx").on(table.tenantId)],
);

export const groupMemberships = pgTable(
  "group_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => studentGroups.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }),
  },
  (table) => [
    index("group_memberships_group_idx").on(table.groupId),
    index("group_memberships_student_idx").on(table.studentId),
  ],
);

// studentGuardians table DROPPED per ADR-0007. Legal-party relationships now
// modeled as IS_LEGAL_PARTY_FOR edges in graph_edges with party_type qualifier
// and temporal validity. See src/db/schema/graph.ts.

export const roleAssignments = pgTable(
  "role_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    roleType: roleTypeEnum("role_type").notNull(),
    scopeKind: scopeKindEnum("scope_kind").notNull(),
    scopeId: uuid("scope_id"),
    isPrimary: text("is_primary").notNull().default("false"),
    sourceBasis: sourceBasisEnum("source_basis").notNull().default("sis"),
    startAt: timestamp("start_at", { withTimezone: true }).notNull().defaultNow(),
    endAt: timestamp("end_at", { withTimezone: true }),
  },
  (table) => [
    index("role_assignments_person_idx").on(table.personId),
    index("role_assignments_scope_idx").on(table.scopeKind, table.scopeId),
  ],
);
