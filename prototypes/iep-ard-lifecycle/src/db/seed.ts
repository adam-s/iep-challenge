/**
 * Seed twelve real-world ARD scenarios.
 *
 * Run: npm run db:seed   (or db:reset && db:migrate first for a clean slate)
 *
 * Creates one tenant + a small cast of canonical persons (LEA rep, parent,
 * gen-ed teacher, special-ed teacher, evaluator, transition designee) + one
 * student per scenario + one meeting per scenario + a full audit_log chain
 * per scenario. Writes the seeded IDs to src/db/seed-snapshot.json so the
 * UI + tests can reference known UUIDs.
 *
 * The scenarios themselves live in src/db/seed/scenarios.ts so adding a new
 * one needs only one file edit.
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "./client";
import {
  auditLogs,
  meetings,
  orgUnits,
  persons,
  roleAssignments,
  students,
  tenants,
  type MeetingParticipant,
} from "./schema";
import { DEBUG } from "@/lib/debug";
import { SCENARIOS, type Scenario } from "./seed/scenarios";

const id = () => randomUUID();

async function reset(db: ReturnType<typeof getDb>) {
  await db.execute(sql`
    TRUNCATE TABLE
      audit_logs,
      domain_events,
      ard_amendments,
      ard_decisions,
      meetings,
      goal_measurements,
      evidence_items,
      lesson_demands,
      lessons,
      implementation_notices,
      messages,
      communication_threads,
      consent_records,
      goals,
      support_obligations,
      service_plans,
      iep_versions,
      ieps,
      group_memberships,
      student_groups,
      section_enrollments,
      sections,
      students,
      role_assignments,
      user_accounts,
      persons,
      graph_edges,
      effective_access,
      tasks,
      service_sessions,
      org_units,
      tenants
    RESTART IDENTITY CASCADE;
  `);
}

interface CanonicalPersons {
  lea: string;
  parent: string;
  gened: string;
  sped: string;
  evaluator: string;
  transition: string;
}

async function seedCanonicalPersons(
  db: ReturnType<typeof getDb>,
  tenantId: string,
): Promise<CanonicalPersons> {
  const ids: CanonicalPersons = {
    lea: id(),
    parent: id(),
    gened: id(),
    sped: id(),
    evaluator: id(),
    transition: id(),
  };
  await db.insert(persons).values([
    { id: ids.lea, tenantId, displayName: "Dr. Lena Ortiz", email: "lortiz@example.edu" },
    { id: ids.parent, tenantId, displayName: "Maya Castillo (parent)", email: "maya@example.com" },
    { id: ids.gened, tenantId, displayName: "Sam Patel (gen-ed)", email: "spatel@example.edu" },
    { id: ids.sped, tenantId, displayName: "Jordan Reyes (sped)", email: "jreyes@example.edu" },
    { id: ids.evaluator, tenantId, displayName: "Dr. Pria Khan (evaluator)", email: "pkhan@example.edu" },
    { id: ids.transition, tenantId, displayName: "Kai Nakamura (transition)", email: "knakamura@example.edu" },
  ]);
  await db.insert(roleAssignments).values([
    { tenantId, personId: ids.lea, roleType: "administrator", scopeKind: "district" },
    { tenantId, personId: ids.parent, roleType: "parent", scopeKind: "student" },
    { tenantId, personId: ids.gened, roleType: "teacher", scopeKind: "school" },
    { tenantId, personId: ids.sped, roleType: "case_manager", scopeKind: "school" },
    { tenantId, personId: ids.evaluator, roleType: "specialist", scopeKind: "district" },
    { tenantId, personId: ids.transition, roleType: "specialist", scopeKind: "district" },
  ]);
  return ids;
}

/**
 * Resolve a scenario participant's `personId` placeholder (e.g. "p-lea",
 * "p-parent") to the real seeded person uuid.
 */
function resolveActor(
  placeholder: string,
  canonical: CanonicalPersons,
): string {
  switch (placeholder) {
    case "p-lea":
      return canonical.lea;
    case "p-parent":
      return canonical.parent;
    case "p-gened":
      return canonical.gened;
    case "p-sped":
      return canonical.sped;
    case "p-eval":
      return canonical.evaluator;
    case "p-transition":
      return canonical.transition;
    default:
      return canonical.lea;
  }
}

function resolveParticipants(
  scenarioParticipants: Scenario["initialContext"]["participants"],
  canonical: CanonicalPersons,
): MeetingParticipant[] {
  return scenarioParticipants.map((p) => ({
    personId: resolveActor(p.personId, canonical),
    role: p.requiredRole,
    signatureAt: p.signatureAt,
    agreement:
      p.agreement === "agree"
        ? "agreed"
        : p.agreement === "disagree"
          ? "disagreed"
          : p.agreement === "agree_with_exceptions"
            ? "agreed_with_exceptions"
            : undefined,
    excusedAt: p.excused?.excusedAt,
    excusedInputProvided: p.excused?.agreementOnFile,
    confirmedAt: p.attendedAt,
  }));
}

async function seedScenario(
  db: ReturnType<typeof getDb>,
  tenantId: string,
  schoolId: string,
  canonical: CanonicalPersons,
  scenario: Scenario,
): Promise<{ studentId: string; meetingId: string }> {
  const studentId = id();
  const meetingId = id();

  await db.insert(students).values({
    id: studentId,
    tenantId,
    legalName: `Student · ${scenario.slug}`,
    preferredName: null,
    dob: null,
    primarySchoolId: schoolId,
    gradeLevel: "9",
    status: "active",
  });

  await db.insert(meetings).values({
    id: meetingId,
    tenantId,
    studentId,
    meetingType: meetingTypeFor(scenario.subtype),
    subtype: scenario.subtype,
    scheduledAt: new Date(),
    participants: resolveParticipants(scenario.initialContext.participants, canonical),
    specialFactorsConsidered: {},
    organizerPersonId: canonical.lea,
    metadata: {
      scenarioSlug: scenario.slug,
      scenarioTitle: scenario.title,
      activePhysicalDanger:
        scenario.initialContext.activePhysicalDanger ?? false,
      expellableOffense: scenario.initialContext.expellableOffense ?? false,
      requiredRoles: scenario.initialContext.requiredRoles,
    },
  });

  for (const step of scenario.steps) {
    await db.insert(auditLogs).values({
      tenantId,
      actorPersonId: resolveActor(step.event.actorPersonId, canonical),
      action: step.event.action,
      resourceKind: "meeting",
      resourceId: meetingId,
      occurredAt: new Date(step.event.at),
      metadata: {
        ...(step.event.metadata ?? {}),
        scenarioSlug: scenario.slug,
        stepTitle: step.title,
        stepNote: step.note,
      },
    });
  }

  return { studentId, meetingId };
}

/**
 * Map an ARD subtype to the legacy `meeting_type` enum value the schema
 * still requires. `meetingType` is federal-shaped; `subtype` is the
 * Texas ARD discriminator. We pick the closest legacy bucket.
 */
function meetingTypeFor(subtype: Scenario["subtype"]):
  | "initial"
  | "annual_review"
  | "amendment"
  | "reevaluation"
  | "placement"
  | "transition" {
  switch (subtype) {
    case "annual":
      return "annual_review";
    case "initial_post_fie":
      return "initial";
    case "manifestation_determination":
    case "dismissal_exit":
      return "annual_review"; // closest existing bucket
    case "transition":
      return "transition";
    case "amendment_without_meeting":
      return "amendment";
    case "reevaluation":
      return "reevaluation";
  }
}

async function main() {
  const db = getDb();
  await reset(db);

  const tenantId = id();
  await db
    .insert(tenants)
    .values({ id: tenantId, name: "ARD Lifecycle Demo District", slug: "ard-demo" });

  const districtId = id();
  const schoolId = id();
  await db.insert(orgUnits).values([
    { id: districtId, tenantId, type: "district", name: "ARD Lifecycle Demo District" },
    { id: schoolId, tenantId, type: "school", name: "ARD Lifecycle Demo HS", parentOrgUnitId: districtId },
  ]);

  const canonical = await seedCanonicalPersons(db, tenantId);

  const created: Array<{
    slug: string;
    studentId: string;
    meetingId: string;
  }> = [];
  for (const scenario of SCENARIOS) {
    const result = await seedScenario(db, tenantId, schoolId, canonical, scenario);
    created.push({ slug: scenario.slug, ...result });
  }

  const snapshot = {
    seededAt: new Date().toISOString(),
    tenantId,
    schoolId,
    canonical,
    scenarios: created,
  };
  writeFileSync(
    join(process.cwd(), "src/db/seed-snapshot.json"),
    JSON.stringify(snapshot, null, 2) + "\n",
  );

  DEBUG("seed", "complete", () => ({
    scenarios: SCENARIOS.length,
    persons: 6,
    students: SCENARIOS.length,
    meetings: SCENARIOS.length,
  }));
  console.log(
    `✓ seeded ${SCENARIOS.length} scenarios (${SCENARIOS.length} meetings, ${SCENARIOS.reduce((acc, s) => acc + s.steps.length, 0)} audit events)`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
