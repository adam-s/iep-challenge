/**
 * Seed a synthetic IEP rights-graph district.
 *
 * Run: npm run db:seed
 *
 * Writes ~1 tenant + 1 district + 2 schools + 6 sections + ~12 students +
 * ~8 staff + ~12 guardians + ~6 IEP versions + goals/supports/services +
 * ~15 implementation notices (mixed acknowledged / unacknowledged) + a
 * subset of service sessions, then projects all stored relationships into
 * graph_edges. Designed so /compliance, /ieps/[id]/notify, and the persona
 * switcher have signal.
 *
 * Snapshot of seeded IDs is written to src/db/seed-snapshot.json so tests and
 * fixtures can reference known UUIDs without re-querying.
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "./client";
import {
  communicationThreads,
  consentRecords,
  domainEvents,
  goals,
  graphEdges,
  groupMemberships,
  iepVersions,
  ieps,
  implementationNotices,
  lessonDemands,
  lessons,
  meetings,
  messages,
  orgUnits,
  persons,
  roleAssignments,
  sectionEnrollments,
  sections,
  servicePlans,
  serviceSessions,
  studentGroups,
  studentGuardians,
  students,
  supportObligations,
  tasks,
  tenants,
  userAccounts,
} from "./schema";
import { DEBUG } from "@/lib/debug";

const TODAY = new Date();
const oneYearAgo = new Date(TODAY);
oneYearAgo.setFullYear(TODAY.getFullYear() - 1);
const thirteenMonthsAgo = new Date(TODAY);
thirteenMonthsAgo.setMonth(TODAY.getMonth() - 13);
const fourMonthsAgo = new Date(TODAY);
fourMonthsAgo.setMonth(TODAY.getMonth() - 4);
const oneMonthAgo = new Date(TODAY);
oneMonthAgo.setMonth(TODAY.getMonth() - 1);

const id = () => randomUUID();

async function reset(db: ReturnType<typeof getDb>) {
  // Truncate every table; CASCADE handles fks. Order doesn't matter with CASCADE.
  await db.execute(sql`
    TRUNCATE TABLE
      tasks,
      service_sessions,
      goal_measurements,
      evidence_items,
      lesson_demands,
      lessons,
      implementation_notices,
      messages,
      communication_threads,
      consent_records,
      meetings,
      goals,
      support_obligations,
      service_plans,
      iep_versions,
      ieps,
      graph_edges,
      effective_access,
      search_chunks,
      audit_logs,
      domain_events,
      group_memberships,
      student_groups,
      student_guardians,
      section_enrollments,
      sections,
      role_assignments,
      user_accounts,
      students,
      persons,
      org_units,
      tenants
    RESTART IDENTITY CASCADE
  `);
}

async function main() {
  const db = getDb();
  DEBUG("seed", "begin");
  await reset(db);

  // === TENANT ===
  const tenantId = id();
  await db.insert(tenants).values({
    id: tenantId,
    name: "Sample Unified School District",
    slug: "sample-usd",
  });

  // === ORG UNITS ===
  const districtId = id();
  const lincolnId = id();
  const rooseveltId = id();
  await db.insert(orgUnits).values([
    {
      id: districtId,
      tenantId,
      type: "district",
      name: "Sample USD",
      schoolYear: "2025-2026",
    },
    {
      id: lincolnId,
      tenantId,
      type: "school",
      name: "Lincoln Elementary",
      parentOrgUnitId: districtId,
      schoolYear: "2025-2026",
    },
    {
      id: rooseveltId,
      tenantId,
      type: "school",
      name: "Roosevelt Middle School",
      parentOrgUnitId: districtId,
      schoolYear: "2025-2026",
    },
  ]);

  // === STAFF PERSONS ===
  const staff = {
    lee: { id: id(), name: "Ms. Lee", role: "teacher", school: lincolnId },
    patel: {
      id: id(),
      name: "Mr. Patel",
      role: "case_manager",
      school: lincolnId,
    },
    rivera: {
      id: id(),
      name: "Ms. Rivera",
      role: "specialist",
      school: districtId,
    },
    cho: { id: id(), name: "Mr. Cho", role: "specialist", school: districtId },
    adams: {
      id: id(),
      name: "Ms. Adams",
      role: "teacher",
      school: rooseveltId,
    },
    brooks: {
      id: id(),
      name: "Mr. Brooks",
      role: "case_manager",
      school: rooseveltId,
    },
    singh: {
      id: id(),
      name: "Dr. Singh",
      role: "administrator",
      school: districtId,
    },
    torres: {
      id: id(),
      name: "Ms. Torres",
      role: "auditor",
      school: districtId,
    },
  } as const;

  await db.insert(persons).values(
    Object.values(staff).map((s) => ({
      id: s.id,
      tenantId,
      displayName: s.name,
      email: `${s.name.toLowerCase().replace(/[^a-z]/g, ".")}@sample.k12`,
    })),
  );

  // === GUARDIANS ===
  const guardianNames = [
    "Parent A",
    "Parent B",
    "Parent C",
    "Parent D",
    "Parent E",
    "Parent F",
    "Parent G",
    "Parent H",
    "Parent I",
    "Parent J",
    "Parent K",
    "Parent L",
  ];
  const guardians = guardianNames.map((name) => ({ id: id(), name }));
  await db.insert(persons).values(
    guardians.map((g) => ({
      id: g.id,
      tenantId,
      displayName: g.name,
      email: `${g.name.toLowerCase().replace(/ /g, ".")}@example.com`,
    })),
  );

  // === USER ACCOUNTS for staff + a couple of guardians (used by persona switcher) ===
  await db.insert(userAccounts).values([
    ...Object.values(staff).map((s) => ({
      id: id(),
      tenantId,
      personId: s.id,
      ssoSubject: `sso:${s.id}`,
    })),
    {
      id: id(),
      tenantId,
      personId: guardians[0].id,
      ssoSubject: `sso:${guardians[0].id}`,
    },
  ]);

  // === ROLE ASSIGNMENTS ===
  const roleRows = [
    { person: staff.lee, scope: lincolnId, type: "teacher" as const },
    { person: staff.patel, scope: lincolnId, type: "case_manager" as const },
    { person: staff.rivera, scope: districtId, type: "specialist" as const },
    { person: staff.cho, scope: districtId, type: "specialist" as const },
    { person: staff.adams, scope: rooseveltId, type: "teacher" as const },
    { person: staff.brooks, scope: rooseveltId, type: "case_manager" as const },
    {
      person: staff.singh,
      scope: districtId,
      type: "administrator" as const,
    },
    { person: staff.torres, scope: districtId, type: "auditor" as const },
  ];
  await db.insert(roleAssignments).values(
    roleRows.map((r) => ({
      id: id(),
      tenantId,
      personId: r.person.id,
      roleType: r.type,
      scopeKind: "school" as const,
      scopeId: r.scope,
      isPrimary: "true",
      sourceBasis: "sis" as const,
      startAt: new Date("2025-08-15"),
    })),
  );
  // Parent role assignments scoped to a student get added below per family.

  // === STUDENTS ===
  const studentSpec = [
    {
      name: "Adam Avery",
      school: lincolnId,
      grade: "3",
      hasIep: true,
      iepAge: "current",
    },
    {
      name: "Bella Brooks",
      school: lincolnId,
      grade: "3",
      hasIep: true,
      iepAge: "stale",
    },
    {
      name: "Cory Chen",
      school: lincolnId,
      grade: "3",
      hasIep: true,
      iepAge: "current",
    },
    {
      name: "Dani Diaz",
      school: lincolnId,
      grade: "3",
      hasIep: false,
    },
    {
      name: "Eli Edwards",
      school: lincolnId,
      grade: "4",
      hasIep: true,
      iepAge: "current",
    },
    {
      name: "Fay Foster",
      school: lincolnId,
      grade: "4",
      hasIep: false,
    },
    {
      name: "Gus Garcia",
      school: lincolnId,
      grade: "4",
      hasIep: false,
    },
    {
      name: "Hana Hill",
      school: lincolnId,
      grade: "4",
      hasIep: false,
    },
    {
      name: "Ivan Iyer",
      school: rooseveltId,
      grade: "7",
      hasIep: true,
      iepAge: "current",
    },
    {
      name: "Jada Jones",
      school: rooseveltId,
      grade: "7",
      hasIep: true,
      iepAge: "current",
    },
    {
      name: "Kai Khan",
      school: rooseveltId,
      grade: "7",
      hasIep: false,
    },
    {
      name: "Liv Lopez",
      school: rooseveltId,
      grade: "7",
      hasIep: false,
    },
  ];
  const studentRecords = studentSpec.map((s) => ({
    ...s,
    id: id(),
  }));
  await db.insert(students).values(
    studentRecords.map((s) => ({
      id: s.id,
      tenantId,
      legalName: s.name,
      preferredName: s.name.split(" ")[0],
      primarySchoolId: s.school,
      gradeLevel: s.grade,
    })),
  );

  // === GUARDIAN LINKS (student_guardians) ===
  // Each student gets 1-2 guardians; cycle through guardians[].
  const guardianLinks: { studentId: string; personId: string }[] = [];
  studentRecords.forEach((s, i) => {
    guardianLinks.push({
      studentId: s.id,
      personId: guardians[i % guardians.length].id,
    });
    if (i % 2 === 0) {
      guardianLinks.push({
        studentId: s.id,
        personId: guardians[(i + 1) % guardians.length].id,
      });
    }
  });
  await db.insert(studentGuardians).values(
    guardianLinks.map((l) => ({
      id: id(),
      tenantId,
      studentId: l.studentId,
      personId: l.personId,
      relationship: "parent",
      legalBasis: "natural_parent",
      startAt: new Date("2020-08-01"),
    })),
  );

  // === SECTIONS ===
  const sectionSpec = [
    { code: "ELA-3A", title: "Reading 3A", school: lincolnId, teacher: staff.lee.id },
    { code: "MTH-3A", title: "Math 3A", school: lincolnId, teacher: staff.lee.id },
    { code: "ELA-4A", title: "Reading 4A", school: lincolnId, teacher: staff.lee.id },
    { code: "ELA-7A", title: "ELA 7A", school: rooseveltId, teacher: staff.adams.id },
    { code: "MTH-7A", title: "Math 7A", school: rooseveltId, teacher: staff.adams.id },
    {
      code: "SCI-7A",
      title: "Science 7A",
      school: rooseveltId,
      teacher: staff.adams.id,
    },
  ];
  const sectionRows = sectionSpec.map((s) => ({ ...s, id: id() }));
  await db.insert(sections).values(
    sectionRows.map((s) => ({
      id: s.id,
      tenantId,
      orgUnitId: s.school,
      courseCode: s.code,
      title: s.title,
      term: "2025-fall",
      teacherOfRecordId: s.teacher,
    })),
  );

  // === ENROLLMENTS ===
  const enrollments: { sectionId: string; studentId: string }[] = [];
  // Lincoln 3rd graders → ELA-3A, MTH-3A
  studentRecords
    .filter((s) => s.school === lincolnId && s.grade === "3")
    .forEach((s) => {
      enrollments.push({
        sectionId: sectionRows.find((r) => r.code === "ELA-3A")!.id,
        studentId: s.id,
      });
      enrollments.push({
        sectionId: sectionRows.find((r) => r.code === "MTH-3A")!.id,
        studentId: s.id,
      });
    });
  // Lincoln 4th graders → ELA-4A
  studentRecords
    .filter((s) => s.school === lincolnId && s.grade === "4")
    .forEach((s) => {
      enrollments.push({
        sectionId: sectionRows.find((r) => r.code === "ELA-4A")!.id,
        studentId: s.id,
      });
    });
  // Roosevelt 7th graders → all 3 sections
  studentRecords
    .filter((s) => s.school === rooseveltId)
    .forEach((s) => {
      ["ELA-7A", "MTH-7A", "SCI-7A"].forEach((code) => {
        enrollments.push({
          sectionId: sectionRows.find((r) => r.code === code)!.id,
          studentId: s.id,
        });
      });
    });
  await db.insert(sectionEnrollments).values(
    enrollments.map((e) => ({
      id: id(),
      tenantId,
      sectionId: e.sectionId,
      studentId: e.studentId,
      startAt: new Date("2025-08-15"),
    })),
  );

  // === STUDENT GROUPS (Reading Intervention) ===
  const readingGroupId = id();
  await db.insert(studentGroups).values({
    id: readingGroupId,
    tenantId,
    groupType: "intervention",
    name: "Reading Intervention",
    orgUnitId: lincolnId,
    ownerPersonId: staff.patel.id,
    startAt: new Date("2025-09-01"),
  });
  const groupStudents = studentRecords
    .filter((s) => s.school === lincolnId && s.hasIep)
    .slice(0, 3);
  await db.insert(groupMemberships).values(
    groupStudents.map((s) => ({
      id: id(),
      tenantId,
      groupId: readingGroupId,
      studentId: s.id,
      startAt: new Date("2025-09-01"),
    })),
  );

  // === IEPs / IEP VERSIONS / GOALS / SUPPORTS / SERVICES ===
  const iepStudents = studentRecords.filter((s) => s.hasIep);
  type IepBundle = {
    iepId: string;
    iepVersionId: string;
    studentId: string;
    studentName: string;
    school: string;
    caseManager: string;
    goals: { id: string; statement: string }[];
    supports: { id: string; description: string; responsible: string }[];
    services: { id: string; type: "speech_language" | "occupational_therapy"; provider: string; minutes: number }[];
  };

  const iepBundles: IepBundle[] = [];

  for (const s of iepStudents) {
    const iepId = id();
    const versionId = id();
    const caseManager =
      s.school === lincolnId ? staff.patel.id : staff.brooks.id;
    const effectiveAt =
      s.iepAge === "stale" ? thirteenMonthsAgo : fourMonthsAgo;
    const annualReviewDueAt = new Date(effectiveAt);
    annualReviewDueAt.setFullYear(annualReviewDueAt.getFullYear() + 1);

    await db.insert(ieps).values({
      id: iepId,
      tenantId,
      studentId: s.id,
      status: "active",
      initialEffectiveDate: effectiveAt.toISOString().slice(0, 10),
      annualReviewDueAt,
    });

    await db.insert(iepVersions).values({
      id: versionId,
      tenantId,
      iepId,
      versionNumber: 1,
      effectiveAt,
      approvalState: "effective",
      summary: `${s.name} — Annual IEP, effective ${effectiveAt.toISOString().slice(0, 10)}`,
    });

    // Goals: 2 per student
    const goalRows = [
      {
        id: id(),
        domain: "reading",
        statement: `${s.name.split(" ")[0]} will read grade-level passages with 90% accuracy.`,
      },
      {
        id: id(),
        domain: "executive_function",
        statement: `${s.name.split(" ")[0]} will initiate independent work within 2 minutes given a visual cue, in 4 of 5 trials.`,
      },
    ];
    await db.insert(goals).values(
      goalRows.map((g) => ({
        id: g.id,
        tenantId,
        iepVersionId: versionId,
        domain: g.domain,
        statement: g.statement,
        baseline: "varies",
        target: "see statement",
        measurementMethod: "weekly probes",
        reportingCadence: "quarterly",
        ownerKind: "person" as const,
        ownerId: caseManager,
      })),
    );

    // Supports: extended time + chunked instructions
    const teacherForStudent =
      s.school === lincolnId ? staff.lee.id : staff.adams.id;
    const supportRows = [
      {
        id: id(),
        type: "accommodation" as const,
        description: "Extended time (1.5x) on classwork and assessments.",
        responsible: teacherForStudent,
      },
      {
        id: id(),
        type: "accommodation" as const,
        description: "Chunked multi-step instructions, presented in writing.",
        responsible: teacherForStudent,
      },
    ];
    await db.insert(supportObligations).values(
      supportRows.map((sp) => ({
        id: sp.id,
        tenantId,
        iepVersionId: versionId,
        supportType: sp.type,
        description: sp.description,
        settingScope: "all_general_education_settings",
        frequency: "as_needed",
        conditions: "When task involves multi-step text instructions.",
        responsiblePartyKind: "person" as const,
        responsiblePartyId: sp.responsible,
      })),
    );

    // Services: 1 SLP service per student, OT for half
    const serviceRows: IepBundle["services"] = [
      {
        id: id(),
        type: "speech_language",
        provider: staff.rivera.id,
        minutes: 60,
      },
    ];
    if (iepStudents.indexOf(s) % 2 === 0) {
      serviceRows.push({
        id: id(),
        type: "occupational_therapy",
        provider: staff.cho.id,
        minutes: 30,
      });
    }
    await db.insert(servicePlans).values(
      serviceRows.map((sv) => ({
        id: sv.id,
        tenantId,
        iepVersionId: versionId,
        serviceType: sv.type,
        providerKind: "person" as const,
        providerId: sv.provider,
        minutes: sv.minutes,
        frequency: "weekly",
        location: "pull_out",
        startAt: effectiveAt,
      })),
    );

    iepBundles.push({
      iepId,
      iepVersionId: versionId,
      studentId: s.id,
      studentName: s.name,
      school: s.school,
      caseManager,
      goals: goalRows,
      supports: supportRows.map((sp) => ({
        id: sp.id,
        description: sp.description,
        responsible: sp.responsible,
      })),
      services: serviceRows,
    });
  }

  // === IMPLEMENTATION NOTICES ===
  // For each IEP version, notify case manager + each support's responsible party + each service provider.
  // Acknowledge most, leave ~one per IEP unacknowledged so /compliance has signal.
  const noticeRows: typeof implementationNotices.$inferInsert[] = [];
  iepBundles.forEach((b, idx) => {
    const recipients = [
      { person: b.caseManager, ref: `iep_version:${b.iepVersionId}` },
      ...b.supports.map((sp) => ({
        person: sp.responsible,
        ref: `support:${sp.id}`,
      })),
      ...b.services.map((sv) => ({
        person: sv.provider,
        ref: `service:${sv.id}`,
      })),
    ];
    recipients.forEach((r, i) => {
      // Skip the second support's notice for the first bundle to leave a clean "not informed" gap.
      const skipDelivery = idx === 0 && i === 2;
      const ackByDefault = !skipDelivery && (i + idx) % 4 !== 3;
      noticeRows.push({
        id: id(),
        tenantId,
        iepVersionId: b.iepVersionId,
        recipientPersonId: r.person,
        responsibilityRef: r.ref,
        channel: "in_app",
        status: skipDelivery
          ? "pending"
          : ackByDefault
            ? "acknowledged"
            : "delivered",
        deliveredAt: skipDelivery ? null : new Date(oneMonthAgo),
        acknowledgedAt: ackByDefault ? new Date(oneMonthAgo) : null,
        createdAt: new Date(oneMonthAgo),
      });
    });
  });
  await db.insert(implementationNotices).values(noticeRows);

  // === SERVICE SESSIONS ===
  // Log a few delivered sessions for most services; leave one service with zero sessions.
  const sessionRows: typeof serviceSessions.$inferInsert[] = [];
  iepBundles.forEach((b, idx) => {
    b.services.forEach((sv, sIdx) => {
      // Skip sessions for the second service of the second IEP — flags /compliance.
      if (idx === 1 && sIdx === 1) return;
      for (let week = 0; week < 4; week++) {
        const scheduled = new Date();
        scheduled.setDate(scheduled.getDate() - week * 7);
        const status = week === 2 ? "missed" : "delivered";
        sessionRows.push({
          id: id(),
          tenantId,
          serviceId: sv.id,
          studentId: b.studentId,
          providerPersonId: sv.provider,
          minutesDelivered: status === "delivered" ? sv.minutes : 0,
          scheduledAt: scheduled,
          deliveredAt: status === "delivered" ? scheduled : null,
          status,
          missReason: status === "missed" ? "student_absent" : null,
        });
      }
    });
  });
  await db.insert(serviceSessions).values(sessionRows);

  // === MEETINGS (annual reviews) ===
  await db.insert(meetings).values(
    iepBundles.map((b) => ({
      id: id(),
      tenantId,
      studentId: b.studentId,
      meetingType: "annual_review" as const,
      scheduledAt: b.studentName === iepBundles[1].studentName ? null : oneMonthAgo,
      organizerPersonId: b.caseManager,
    })),
  );

  // === A SAMPLE COMMUNICATION THREAD ===
  const threadId = id();
  await db.insert(communicationThreads).values({
    id: threadId,
    tenantId,
    studentId: iepBundles[0].studentId,
    subject: "Reading goal — week update",
    createdBy: iepBundles[0].caseManager,
    privacyTier: "family_visible",
  });
  await db.insert(messages).values({
    id: id(),
    tenantId,
    threadId,
    senderPersonId: iepBundles[0].caseManager,
    body: "Sharing this week's reading-goal probe results. Let me know any questions.",
  });

  // === A SAMPLE CONSENT RECORD ===
  await db.insert(consentRecords).values({
    id: id(),
    tenantId,
    studentId: iepBundles[0].studentId,
    consentingPartyPersonId: guardians[0].id,
    consentingPartyKind: "parent",
    consentType: "initial_services",
    legalBasis: "IDEA Part B",
    status: "received",
    requestedAt: oneYearAgo,
    effectiveAt: oneYearAgo,
  });

  // === LESSONS + DEMAND TAGS ===
  // ~20 lessons across the 6 sections, biased so /today (and the matcher)
  // have signal: lessons over the past 7 days, today, and the next 2 days.
  // Demand tags chosen so most students see at least one matched support.
  type LessonSpec = {
    sectionCode: string;
    title: string;
    dayOffset: number; // 0 = today, -3 = three days ago
    timeOfDay: { h: number; m: number };
    durationMinutes: number;
    assessmentType: "none" | "formative" | "summative";
    standards: string[];
    demands: Array<typeof lessonDemands.$inferInsert.demandKind>;
  };
  const lessonSpecs: LessonSpec[] = [
    // Lincoln 3rd grade reading
    { sectionCode: "ELA-3A", title: "Close reading: short folktale", dayOffset: -3, timeOfDay: { h: 9, m: 0 }, durationMinutes: 45, assessmentType: "none", standards: ["RL.3.1", "RL.3.2"], demands: ["text_heavy", "sustained_attention"] },
    { sectionCode: "ELA-3A", title: "Compare two narrators (paired text)", dayOffset: -1, timeOfDay: { h: 9, m: 0 }, durationMinutes: 45, assessmentType: "formative", standards: ["RL.3.6"], demands: ["text_heavy", "abstract_reasoning", "written_response"] },
    { sectionCode: "ELA-3A", title: "Vocabulary: context clues", dayOffset: 0, timeOfDay: { h: 9, m: 0 }, durationMinutes: 45, assessmentType: "none", standards: ["L.3.4"], demands: ["novel_content", "oral_response"] },
    { sectionCode: "ELA-3A", title: "Fiction unit assessment", dayOffset: 2, timeOfDay: { h: 9, m: 0 }, durationMinutes: 60, assessmentType: "summative", standards: ["RL.3.1", "RL.3.2", "RL.3.3"], demands: ["text_heavy", "written_response", "sustained_attention"] },
    // Lincoln 3rd grade math
    { sectionCode: "MTH-3A", title: "Multi-step word problems", dayOffset: -2, timeOfDay: { h: 10, m: 30 }, durationMinutes: 50, assessmentType: "formative", standards: ["3.OA.D.8"], demands: ["multi_step", "abstract_reasoning"] },
    { sectionCode: "MTH-3A", title: "Fraction models on a number line", dayOffset: 0, timeOfDay: { h: 10, m: 30 }, durationMinutes: 50, assessmentType: "none", standards: ["3.NF.A.2"], demands: ["abstract_reasoning", "fine_motor"] },
    { sectionCode: "MTH-3A", title: "Mixed practice + exit ticket", dayOffset: 1, timeOfDay: { h: 10, m: 30 }, durationMinutes: 45, assessmentType: "formative", standards: ["3.NF.A.2", "3.OA.D.8"], demands: ["fast_paced", "multi_step"] },
    // Lincoln 4th grade reading
    { sectionCode: "ELA-4A", title: "Informational text: structure", dayOffset: -4, timeOfDay: { h: 11, m: 30 }, durationMinutes: 45, assessmentType: "none", standards: ["RI.4.5"], demands: ["text_heavy", "abstract_reasoning"] },
    { sectionCode: "ELA-4A", title: "Group discussion + jigsaw", dayOffset: -1, timeOfDay: { h: 11, m: 30 }, durationMinutes: 45, assessmentType: "formative", standards: ["SL.4.1"], demands: ["group_work", "oral_response"] },
    { sectionCode: "ELA-4A", title: "Argument paragraph drafting", dayOffset: 0, timeOfDay: { h: 11, m: 30 }, durationMinutes: 50, assessmentType: "none", standards: ["W.4.1"], demands: ["written_response", "sustained_attention"] },
    // Roosevelt ELA
    { sectionCode: "ELA-7A", title: "Author's craft: figurative language", dayOffset: -2, timeOfDay: { h: 8, m: 30 }, durationMinutes: 50, assessmentType: "none", standards: ["RL.7.4"], demands: ["text_heavy", "abstract_reasoning"] },
    { sectionCode: "ELA-7A", title: "Socratic seminar: theme", dayOffset: 0, timeOfDay: { h: 8, m: 30 }, durationMinutes: 60, assessmentType: "formative", standards: ["RL.7.2", "SL.7.1"], demands: ["group_work", "oral_response", "abstract_reasoning"] },
    { sectionCode: "ELA-7A", title: "Argumentative essay (timed)", dayOffset: 2, timeOfDay: { h: 8, m: 30 }, durationMinutes: 60, assessmentType: "summative", standards: ["W.7.1"], demands: ["written_response", "fast_paced", "sustained_attention"] },
    // Roosevelt math
    { sectionCode: "MTH-7A", title: "Proportional relationships", dayOffset: -3, timeOfDay: { h: 10, m: 0 }, durationMinutes: 50, assessmentType: "none", standards: ["7.RP.A.2"], demands: ["abstract_reasoning", "multi_step"] },
    { sectionCode: "MTH-7A", title: "Scale drawings + measurement lab", dayOffset: 0, timeOfDay: { h: 10, m: 0 }, durationMinutes: 55, assessmentType: "formative", standards: ["7.G.A.1"], demands: ["fine_motor", "multi_step", "group_work"] },
    { sectionCode: "MTH-7A", title: "Equations: solving multi-step", dayOffset: 1, timeOfDay: { h: 10, m: 0 }, durationMinutes: 50, assessmentType: "formative", standards: ["7.EE.B.4"], demands: ["multi_step", "abstract_reasoning"] },
    // Roosevelt science
    { sectionCode: "SCI-7A", title: "Cell parts and functions", dayOffset: -2, timeOfDay: { h: 13, m: 0 }, durationMinutes: 50, assessmentType: "none", standards: ["MS-LS1-2"], demands: ["novel_content", "text_heavy"] },
    { sectionCode: "SCI-7A", title: "Microscope lab (groups of 3)", dayOffset: 0, timeOfDay: { h: 13, m: 0 }, durationMinutes: 60, assessmentType: "formative", standards: ["MS-LS1-1"], demands: ["fine_motor", "group_work", "sustained_attention"] },
    { sectionCode: "SCI-7A", title: "Lab write-up", dayOffset: 1, timeOfDay: { h: 13, m: 0 }, durationMinutes: 50, assessmentType: "summative", standards: ["MS-LS1-1", "WHST.6-8.2"], demands: ["written_response", "sustained_attention"] },
    { sectionCode: "SCI-7A", title: "Cell unit review (Q&A)", dayOffset: 2, timeOfDay: { h: 13, m: 0 }, durationMinutes: 45, assessmentType: "none", standards: ["MS-LS1-2"], demands: ["fast_paced", "oral_response"] },
  ];

  type LessonRow = typeof lessons.$inferInsert;
  type LessonDemandRow = typeof lessonDemands.$inferInsert;
  const lessonRows: LessonRow[] = [];
  const demandRows: LessonDemandRow[] = [];

  for (const spec of lessonSpecs) {
    const section = sectionRows.find((s) => s.code === spec.sectionCode);
    if (!section) continue;
    const lessonId = id();
    const scheduled = new Date(TODAY);
    scheduled.setDate(scheduled.getDate() + spec.dayOffset);
    scheduled.setHours(spec.timeOfDay.h, spec.timeOfDay.m, 0, 0);
    lessonRows.push({
      id: lessonId,
      tenantId,
      sectionId: section.id,
      title: spec.title,
      scheduledAt: scheduled,
      durationMinutes: spec.durationMinutes,
      standards: spec.standards,
      assessmentType: spec.assessmentType,
      createdByPersonId: section.teacher,
    });
    for (const demandKind of spec.demands) {
      demandRows.push({
        id: id(),
        tenantId,
        lessonId,
        demandKind,
      });
    }
  }
  await db.insert(lessons).values(lessonRows);
  await db.insert(lessonDemands).values(demandRows);

  // === GRAPH EDGES — projection from stored facts ===
  type EdgeInsert = typeof graphEdges.$inferInsert;
  const edgeRows: EdgeInsert[] = [];
  const edge = (
    predicate: EdgeInsert["predicate"],
    subjectKind: EdgeInsert["subjectKind"],
    subjectId: string,
    objectKind: EdgeInsert["objectKind"],
    objectId: string,
    extra: Partial<EdgeInsert> = {},
  ) => {
    edgeRows.push({
      id: id(),
      tenantId,
      predicate,
      subjectKind,
      subjectId,
      objectKind,
      objectId,
      derived: false,
      sourceBasis: "manual",
      ...extra,
    });
  };

  // HAS_ROLE / SCOPED_TO
  for (const r of roleRows) {
    edge("HAS_ROLE", "person", r.person.id, "org_unit", r.scope, {
      sourceBasis: "sis",
    });
    edge("SCOPED_TO", "person", r.person.id, "org_unit", r.scope, {
      sourceBasis: "sis",
    });
  }

  // GUARDIAN_OF (one row per link)
  for (const l of guardianLinks) {
    edge("GUARDIAN_OF", "person", l.personId, "student", l.studentId, {
      sourceBasis: "sis",
    });
  }

  // TEACHES (teacher → section)
  for (const sec of sectionRows) {
    edge("TEACHES", "person", sec.teacher, "section", sec.id, {
      sourceBasis: "sis",
    });
  }

  // ENROLLED_IN (student → section)
  for (const e of enrollments) {
    edge("ENROLLED_IN", "student", e.studentId, "section", e.sectionId, {
      sourceBasis: "sis",
    });
  }

  // MEMBER_OF (student → student_group)
  for (const m of groupStudents) {
    edge("MEMBER_OF", "student", m.id, "student_group", readingGroupId, {
      sourceBasis: "manual",
    });
  }

  // CASE_MANAGES (case manager → student)
  for (const b of iepBundles) {
    edge("CASE_MANAGES", "person", b.caseManager, "student", b.studentId, {
      sourceBasis: "iep",
    });
  }

  // HAS_ACTIVE_IEP (student → iep_version)
  for (const b of iepBundles) {
    edge(
      "HAS_ACTIVE_IEP",
      "student",
      b.studentId,
      "iep_version",
      b.iepVersionId,
      { sourceBasis: "iep" },
    );
  }

  // CONTAINS (iep_version → goal/support/service)
  for (const b of iepBundles) {
    for (const g of b.goals) {
      edge("CONTAINS", "iep_version", b.iepVersionId, "goal", g.id, {
        sourceBasis: "iep",
      });
    }
    for (const s of b.supports) {
      edge("CONTAINS", "iep_version", b.iepVersionId, "support", s.id, {
        sourceBasis: "iep",
      });
    }
    for (const sv of b.services) {
      edge(
        "CONTAINS",
        "iep_version",
        b.iepVersionId,
        "service_plan",
        sv.id,
        { sourceBasis: "iep" },
      );
    }
  }

  // RESPONSIBLE_FOR (person → support / service)
  // PROVIDES_SERVICE_TO (provider person → student)
  // MUST_BE_INFORMED_OF (responsible person → iep_version)
  for (const b of iepBundles) {
    const informed = new Set<string>();
    informed.add(b.caseManager);

    for (const sp of b.supports) {
      edge("RESPONSIBLE_FOR", "person", sp.responsible, "support", sp.id, {
        sourceBasis: "iep",
        sourceRef: `iep_version:${b.iepVersionId}`,
      });
      informed.add(sp.responsible);
    }
    for (const sv of b.services) {
      edge(
        "RESPONSIBLE_FOR",
        "person",
        sv.provider,
        "service_plan",
        sv.id,
        {
          sourceBasis: "iep",
          sourceRef: `iep_version:${b.iepVersionId}`,
        },
      );
      edge("PROVIDES_SERVICE_TO", "person", sv.provider, "student", b.studentId, {
        sourceBasis: "iep",
      });
      informed.add(sv.provider);
    }

    for (const personId of informed) {
      edge(
        "MUST_BE_INFORMED_OF",
        "person",
        personId,
        "iep_version",
        b.iepVersionId,
        { sourceBasis: "iep" },
      );
    }
  }

  // PROVES_NOTICE_FOR (notice → iep_version) — link delivered notices into the graph.
  // Skipping evidence/task edges for v1.

  // Insert in batches to keep statements small.
  for (let i = 0; i < edgeRows.length; i += 500) {
    await db.insert(graphEdges).values(edgeRows.slice(i, i + 500));
  }

  // === DOMAIN EVENT (initial seed marker) ===
  await db.insert(domainEvents).values({
    id: id(),
    tenantId,
    eventType: "tenant.seeded",
    aggregateKind: "person",
    aggregateId: staff.singh.id,
    payload: { note: "Initial synthetic seed", scriptVersion: 1 },
  });

  // === A SAMPLE TASK ===
  await db.insert(tasks).values({
    id: id(),
    tenantId,
    studentId: iepBundles[0].studentId,
    taskType: "log_evidence",
    title: "Log this week's reading probe",
    ownerPersonId: iepBundles[0].caseManager,
    dueAt: new Date(TODAY.getTime() + 7 * 86400 * 1000),
  });

  // === SNAPSHOT ===
  const snapshot = {
    tenantId,
    orgs: { districtId, lincolnId, rooseveltId },
    staff: Object.fromEntries(
      Object.entries(staff).map(([k, v]) => [k, { id: v.id, name: v.name }]),
    ),
    guardians: guardians.map((g) => ({ id: g.id, name: g.name })),
    students: studentRecords.map((s) => ({
      id: s.id,
      name: s.name,
      school: s.school,
      grade: s.grade,
      hasIep: s.hasIep,
    })),
    sections: sectionRows.map((s) => ({
      id: s.id,
      code: s.code,
      title: s.title,
      teacherId: s.teacher,
    })),
    iepBundles: iepBundles.map((b) => ({
      iepId: b.iepId,
      iepVersionId: b.iepVersionId,
      studentId: b.studentId,
      studentName: b.studentName,
      caseManagerId: b.caseManager,
      goalIds: b.goals.map((g) => g.id),
      supportIds: b.supports.map((s) => s.id),
      serviceIds: b.services.map((s) => s.id),
    })),
    counts: {
      persons: Object.keys(staff).length + guardians.length,
      students: studentRecords.length,
      sections: sectionRows.length,
      ieps: iepBundles.length,
      iepVersions: iepBundles.length,
      enrollments: enrollments.length,
      implementationNotices: noticeRows.length,
      serviceSessions: sessionRows.length,
      lessons: lessonRows.length,
      lessonDemands: demandRows.length,
      graphEdges: edgeRows.length,
    },
    seededAt: new Date().toISOString(),
  };
  writeFileSync(
    join(process.cwd(), "src/db/seed-snapshot.json"),
    JSON.stringify(snapshot, null, 2),
  );

  DEBUG("seed", "complete", () => snapshot.counts as Record<string, unknown>);
  console.log("✓ seed complete");
  console.log(snapshot.counts);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("seed failed:", err);
    process.exit(1);
  });
