/**
 * Seed the Cedar Falls ISD demo district.
 *
 * Run: npm run db:seed
 *
 * Loads a 6-school district with ~120 students, 25+ named scenarios that
 * exercise specific IEP failure modes (overdue ARDs, FIIE clock at day 47,
 * MDR overdue by 3 days, IAES placement, restraint with overdue written
 * notice, foster + bio split consent, Spanish-mandatory family without
 * translation on file, etc.), and the supporting cast of staff, families,
 * IEPs, evaluations, PWNs, sessions, measurements, and graph edges.
 *
 * The roster is intentional storytelling, not random data — see
 * src/db/seed/types.ts (ScenarioTag) for the catalog and
 * src/db/seed/students.ts (NAMED_STUDENTS) for the named cases.
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { getDb } from "./client";
import {
  communicationThreads,
  consentRecords,
  disciplineIncidents,
  domainEvents,
  evaluations,
  evidenceItems,
  goalMeasurements,
  goals,
  graphEdges,
  iaesPlacements,
  iepVersions,
  ieps,
  implementationNotices,
  manifestationDeterminations,
  meetings,
  messages,
  orgUnits,
  persons,
  priorWrittenNotices,
  recordsRequests,
  reedRecords,
  restraintIncidents,
  roleAssignments,
  section504Plans,
  sectionEnrollments,
  sections,
  servicePlans,
  serviceSessions,
  students,
  supportObligations,
  tenants,
  userAccounts,
} from "./schema";
import { DEBUG } from "@/lib/debug";

import {
  DISTRICT_NAME,
  DISTRICT_SLUG,
  SCHOOL_META,
  SCHOOL_YEAR,
  id,
  stableId,
  type SchoolKey,
} from "./seed/types";
import { SCHOOL_KEYS, SECTION_SEEDS, STAFF_SEEDS, staffByKey } from "./seed/district";
import { buildFillerStudents, NAMED_STUDENTS } from "./seed/students";
import { buildFamilies } from "./seed/families";
import { buildIepBundles, countIepRows, validateStaffKeys } from "./seed/ieps";
import {
  buildConsents,
  buildEvaluations,
  buildMeetings,
  buildPwns,
  buildReeds,
} from "./seed/timeline";
import {
  buildGoalMeasurements,
  buildImplementationNotices,
  buildServiceSessions,
  buildSupportDeliveries,
} from "./seed/operations";
import {
  buildDisciplineIncidents,
  buildIaesPlacements,
  buildManifestationDeterminations,
  buildRecordsRequests,
  buildRestraintIncidents,
  buildSection504Plans,
} from "./seed/discipline";

// OBL-033 — which goal domains each service type can plausibly support.
// Used at seed time so every seeded service line passes the linkage validator;
// authoring UI sets this explicitly. Keep in sync with goal template domains.
function serviceTypeGoalDomains(serviceType: string): string[] {
  switch (serviceType) {
    case "special_education":
      return [
        "reading",
        "written_expression",
        "mathematics",
        "executive_function",
        "functional_life_skills",
        "transition",
      ];
    case "speech_language":
      return ["speech_language", "social_communication"];
    case "occupational_therapy":
      return ["written_expression", "executive_function", "functional_life_skills"];
    case "physical_therapy":
      return ["functional_life_skills"];
    case "counseling":
      return ["behavior", "social_communication"];
    case "behavioral_support":
      return ["behavior"];
    default:
      return [];
  }
}

// ── Reset ──────────────────────────────────────────────────────────────

async function reset(db: ReturnType<typeof getDb>) {
  await db.execute(sql`
    TRUNCATE TABLE
      restraint_incidents,
      iaes_placements,
      manifestation_determinations,
      discipline_incidents,
      records_requests,
      section_504_plans,
      reed_records,
      evaluations,
      tasks,
      service_sessions,
      goal_measurements,
      evidence_items,
      lesson_demands,
      lessons,
      implementation_notices,
      prior_written_notices,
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

// ── Main ────────────────────────────────────────────────────────────────

async function main() {
  const db = getDb();
  DEBUG("seed", "begin");
  await reset(db);

  // ── 1. Tenant + Org Units ────────────────────────────────────────────
  // tenant + district + school IDs are stable so the persona-switcher
  // cookie and any URL referencing them survive reseeds.
  const tenantId = stableId("tenants", DISTRICT_SLUG);
  await db.insert(tenants).values({
    id: tenantId,
    name: DISTRICT_NAME,
    slug: DISTRICT_SLUG,
  });

  const districtId = stableId("districts", DISTRICT_SLUG);
  const schoolIdByKey = new Map<SchoolKey, string>();
  await db.insert(orgUnits).values([
    {
      id: districtId,
      tenantId,
      type: "district",
      name: DISTRICT_NAME,
      schoolYear: SCHOOL_YEAR,
    },
    ...SCHOOL_KEYS.map((key) => {
      const orgId = stableId("schools", key);
      schoolIdByKey.set(key, orgId);
      return {
        id: orgId,
        tenantId,
        type: "school" as const,
        name: SCHOOL_META[key].name,
        parentOrgUnitId: districtId,
        schoolYear: SCHOOL_YEAR,
        metadata: { type: SCHOOL_META[key].type, gradeBand: SCHOOL_META[key].gradeBand },
      };
    }),
  ]);

  function orgIdForStaff(homeSchool: SchoolKey | "district"): string {
    if (homeSchool === "district") return districtId;
    const schoolId = schoolIdByKey.get(homeSchool);
    if (!schoolId) throw new Error(`Missing org id for school ${homeSchool}`);
    return schoolId;
  }

  // ── 2. Staff (persons) ───────────────────────────────────────────────
  await db.insert(persons).values(
    STAFF_SEEDS.map((s) => ({
      id: s.id,
      tenantId,
      displayName: s.displayName,
      email: s.email,
      phone: s.phone ?? null,
      preferredLanguage: s.preferredLanguage ?? "en",
    })),
  );

  // User accounts so the persona switcher discovers all staff.
  await db.insert(userAccounts).values(
    STAFF_SEEDS.map((s) => ({
      id: id(),
      tenantId,
      personId: s.id,
      ssoSubject: `sso:${s.id}`,
    })),
  );

  // Role assignments
  await db.insert(roleAssignments).values(
    STAFF_SEEDS.map((s) => ({
      id: id(),
      tenantId,
      personId: s.id,
      roleType: s.role,
      scopeKind: s.homeSchool === "district" ? ("district" as const) : ("school" as const),
      scopeId: orgIdForStaff(s.homeSchool),
      isPrimary: "true",
      sourceBasis: "sis" as const,
      startAt: s.startAt ?? new Date(`${SCHOOL_YEAR.split("-")[0]}-08-15`),
    })),
  );

  // ── 3. Sections ──────────────────────────────────────────────────────
  await db.insert(sections).values(
    SECTION_SEEDS.map((sec) => ({
      id: sec.id,
      tenantId,
      orgUnitId: schoolIdByKey.get(sec.schoolKey)!,
      courseCode: sec.courseCode,
      title: sec.title,
      term: `${SCHOOL_YEAR.split("-")[0]}-fall`,
      scheduleBlock: sec.scheduleBlock ?? null,
      teacherOfRecordId: staffByKey(sec.teacherKey).id,
    })),
  );

  // ── 4. Students ──────────────────────────────────────────────────────
  const roster = [...NAMED_STUDENTS, ...buildFillerStudents()];
  await db.insert(students).values(
    roster.map((s) => ({
      id: s.id,
      tenantId,
      legalName: s.legalName,
      preferredName: s.preferredName,
      dob: s.dob.toISOString().slice(0, 10),
      primarySchoolId: schoolIdByKey.get(s.homeSchool)!,
      gradeLevel: s.gradeLevel,
      eligibilityType: s.eligibility,
      suspectedDisabilityFlag: !!s.suspectedDisabilityFlag,
      primaryLanguage: s.primaryLanguage,
      metadata: {
        scenario: s.scenario,
        primaryDisability: s.primaryDisability,
      },
    })),
  );

  // Enrollments — drop every student in their grade's sections.
  const enrollmentRows: { studentId: string; sectionId: string }[] = [];
  for (const student of roster) {
    const sectionsAtSchool = SECTION_SEEDS.filter(
      (sec) => sec.schoolKey === student.homeSchool,
    );
    for (const sec of sectionsAtSchool) {
      // Elementary: only sections marked for the student's grade.
      const isElementary = SCHOOL_META[student.homeSchool].type === "elementary";
      if (isElementary) {
        const gradeMatchesSection = sec.courseCode.includes(student.gradeLevel);
        if (!gradeMatchesSection) continue;
      }
      enrollmentRows.push({ studentId: student.id, sectionId: sec.id });
    }
  }
  if (enrollmentRows.length > 0) {
    await db.insert(sectionEnrollments).values(
      enrollmentRows.map((r) => ({
        id: id(),
        tenantId,
        sectionId: r.sectionId,
        studentId: r.studentId,
        startAt: new Date(`${SCHOOL_YEAR.split("-")[0]}-08-15`),
      })),
    );
  }

  // ── 5. Families (guardians + legal-party edges) ──────────────────────
  const families = buildFamilies(roster);
  const guardianPersons = new Map<string, ReturnType<typeof guardianRowsFor>>();
  function guardianRowsFor(g: (typeof families)[number]["guardian"]) {
    return {
      id: g.id,
      tenantId,
      displayName: g.displayName,
      email: g.email,
      phone: g.phone,
      preferredLanguage: g.preferredLanguage,
    };
  }
  // Deduplicate guardians (some are shared, e.g. surrogate appears once but is
  // already in STAFF_SEEDS).
  const guardianRowsToInsert: ReturnType<typeof guardianRowsFor>[] = [];
  const staffIds = new Set(STAFF_SEEDS.map((s) => s.id));
  for (const f of families) {
    if (staffIds.has(f.guardian.id)) continue; // surrogate already inserted as staff
    if (guardianPersons.has(f.guardian.id)) continue;
    const row = guardianRowsFor(f.guardian);
    guardianPersons.set(f.guardian.id, row);
    guardianRowsToInsert.push(row);
  }
  if (guardianRowsToInsert.length > 0) {
    await db.insert(persons).values(guardianRowsToInsert);
  }

  // Primary guardian id by student (first non-self-adult guardian; falls back
  // to the only guardian).
  const primaryGuardianIdByStudent = new Map<string, string>();
  for (const f of families) {
    if (primaryGuardianIdByStudent.has(f.studentId)) continue;
    primaryGuardianIdByStudent.set(f.studentId, f.guardian.id);
  }

  // ── 6. IEPs / Goals / Supports / Services ────────────────────────────
  const bundles = buildIepBundles(roster);
  validateStaffKeys(bundles);

  if (bundles.length > 0) {
    await db.insert(ieps).values(
      bundles.map((b) => ({
        id: b.iepId,
        tenantId,
        studentId: b.studentId,
        status: "active" as const,
        initialEffectiveDate: b.effectiveAt.toISOString().slice(0, 10),
        annualReviewDueAt: b.annualReviewDueAt,
      })),
    );
    await db.insert(iepVersions).values(
      bundles.map((b) => ({
        id: b.iepVersionId,
        tenantId,
        iepId: b.iepId,
        versionNumber: 1,
        effectiveAt: b.effectiveAt,
        approvalState: b.approvalState,
        summary: `${b.studentLegalName} — annual IEP effective ${b.effectiveAt.toISOString().slice(0, 10)}`,
      })),
    );

    const goalRows = bundles.flatMap((b) =>
      b.goals.map((g) => ({
        id: g.id,
        tenantId,
        iepVersionId: b.iepVersionId,
        domain: g.template.domain,
        timeframe: g.template.timeframe,
        conditions: g.template.conditions,
        behavior: g.template.behavior,
        criterion: g.template.criterion,
        statement: g.template.statement(b.studentPreferredName),
        baseline: g.template.baseline,
        target: g.template.target,
        measurementMethod: g.template.measurementMethod,
        reportingCadence: g.template.reportingCadence,
        teksCode: g.template.teksCode ?? null,
        promptLevel: g.template.promptLevel ?? null,
        ownerKind: "person" as const,
        ownerId: staffByKey(g.ownerStaffKey).id,
      })),
    );
    if (goalRows.length > 0) await db.insert(goals).values(goalRows);

    const supportRows = bundles.flatMap((b) =>
      b.supports.map((s) => ({
        id: s.id,
        tenantId,
        iepVersionId: b.iepVersionId,
        supportType: s.template.supportType,
        description: s.template.description,
        settingScope: s.template.settingScope,
        frequency: s.template.frequency,
        conditions: s.template.conditions,
        responsiblePartyKind: "person" as const,
        responsiblePartyId: staffByKey(s.responsibleStaffKey).id,
      })),
    );
    if (supportRows.length > 0) await db.insert(supportObligations).values(supportRows);

    const serviceRows = bundles.flatMap((b) => {
      const bundleDomains = b.goals.map((g) => g.template.domain);
      return b.services.map((s) => {
        const allowed = serviceTypeGoalDomains(s.template.serviceType);
        const intersect = bundleDomains.filter((d) => allowed.includes(d));
        const covered = intersect.length > 0 ? Array.from(new Set(intersect)) : bundleDomains.slice(0, 1);
        return {
          id: s.id,
          tenantId,
          iepVersionId: b.iepVersionId,
          serviceType: s.template.serviceType,
          providerKind: "person" as const,
          providerId: staffByKey(s.providerStaffKey).id,
          minutes: s.template.minutes,
          frequency: s.template.frequency,
          location: s.template.location,
          startAt: b.effectiveAt,
          goalDomainCovered: covered,
        };
      });
    });
    if (serviceRows.length > 0) await db.insert(servicePlans).values(serviceRows);

    // ── 6b. Draft v2 for Maya — exercises Cluster 1 finalize flow ─────
    // The handoff plan calls out: "Add one draft version to seed/ieps.ts
    // for Maya as part of step 1." This gives the acceptance walkthrough
    // a draft IEP to land on, with one goal deliberately missing
    // `criterion` so the disabled finalize button is visible from row one.
    const mayaBundle = bundles.find(
      (b) => b.studentLegalName === "Maya Hernández",
    );
    if (mayaBundle) {
      const draftVersionId = stableId("iep_versions", `${mayaBundle.studentLegalName}:v2:draft`);
      const draftEffective = new Date(mayaBundle.effectiveAt);
      draftEffective.setFullYear(draftEffective.getFullYear() + 1);
      await db.insert(iepVersions).values({
        id: draftVersionId,
        tenantId,
        iepId: mayaBundle.iepId,
        versionNumber: 2,
        effectiveAt: draftEffective,
        approvalState: "draft",
        summary: `${mayaBundle.studentLegalName} — annual review draft, pending finalization`,
      });
      await db.insert(goals).values(
        mayaBundle.goals.map((g, idx) => ({
          id: id(),
          tenantId,
          iepVersionId: draftVersionId,
          domain: g.template.domain,
          // First goal is intentionally missing `criterion` — demos the
          // OBL-011 disabled finalize state. Others are structurally fine.
          timeframe: g.template.timeframe,
          conditions: g.template.conditions,
          behavior: g.template.behavior,
          criterion: idx === 0 ? "" : g.template.criterion,
          statement: g.template.statement(mayaBundle.studentPreferredName),
          baseline: g.template.baseline,
          target: g.template.target,
          measurementMethod: g.template.measurementMethod,
          reportingCadence: g.template.reportingCadence,
          teksCode: g.template.teksCode ?? null,
          promptLevel: g.template.promptLevel ?? null,
          ownerKind: "person" as const,
          ownerId: staffByKey(g.ownerStaffKey).id,
        })),
      );
      const draftDomains = mayaBundle.goals.map((g) => g.template.domain);
      await db.insert(servicePlans).values(
        mayaBundle.services.map((s) => {
          const allowed = serviceTypeGoalDomains(s.template.serviceType);
          const intersect = draftDomains.filter((d) => allowed.includes(d));
          const covered =
            intersect.length > 0
              ? Array.from(new Set(intersect))
              : draftDomains.slice(0, 1);
          return {
            id: id(),
            tenantId,
            iepVersionId: draftVersionId,
            serviceType: s.template.serviceType,
            providerKind: "person" as const,
            providerId: staffByKey(s.providerStaffKey).id,
            minutes: s.template.minutes,
            frequency: s.template.frequency,
            location: s.template.location,
            startAt: draftEffective,
            goalDomainCovered: covered,
          };
        }),
      );
    }
  }

  // ── 7. Evaluations + REED ────────────────────────────────────────────
  const evaluationsBuilt = buildEvaluations(roster);
  if (evaluationsBuilt.length > 0) {
    await db.insert(evaluations).values(
      evaluationsBuilt.map((e) => ({
        id: e.id,
        tenantId,
        studentId: e.studentId,
        evaluationType: e.evaluationType,
        state: e.state,
        consentReceivedAt: e.consentReceivedAt?.toISOString().slice(0, 10) ?? null,
        reportDueAt: e.reportDueAt?.toISOString().slice(0, 10) ?? null,
        reportFinalizedAt: e.reportFinalizedAt?.toISOString().slice(0, 10) ?? null,
        conductedByPersonId: staffByKey(e.conductedByStaffKey).id,
        assessmentsConducted: e.assessments,
        metadata: { hearingRisk: !!e.hearingRisk },
      })),
    );
  }

  const reedsBuilt = buildReeds(evaluationsBuilt);
  if (reedsBuilt.length > 0) {
    await db.insert(reedRecords).values(
      reedsBuilt.map((r) => ({
        id: r.id,
        tenantId,
        studentId: r.studentId,
        evaluationId: r.evaluationId,
        conductedAt: r.conductedAt.toISOString().slice(0, 10),
        attendees: r.attendees,
        additionalAssessmentsNeeded: r.additionalAssessmentsNeeded,
        rationale: r.rationale,
        parentInformedOfRightToRequestAt:
          r.parentInformedOfRightToRequestAt?.toISOString().slice(0, 10) ?? null,
      })),
    );
  }

  // ── 8. PWNs + Consents + Meetings ────────────────────────────────────
  const pwnsBuilt = buildPwns(roster, bundles);
  if (pwnsBuilt.length > 0) {
    await db.insert(priorWrittenNotices).values(
      pwnsBuilt.map((p) => ({
        id: p.id,
        tenantId,
        studentId: p.studentId,
        triggerEvent: p.triggerEvent,
        triggerScope: p.triggerScope,
        status: p.status,
        actionDescription: p.actionDescription,
        rationale: p.rationale,
        evaluationBasis: p.evaluationBasis,
        proceduralSafeguardsStatement: p.proceduralSafeguardsStatement,
        parentAssistanceSources: p.parentAssistanceSources,
        optionsConsidered: p.optionsConsidered,
        otherRelevantFactors: p.otherRelevantFactors,
        parentLanguage: p.parentLanguage,
        translatedAt: p.translatedAt,
        deliveredAt: p.deliveredAt,
        acknowledgedAt: p.acknowledgedAt,
        proposedEffectiveDate: p.proposedEffectiveDate?.toISOString().slice(0, 10) ?? null,
        draftedByPersonId: staffByKey(p.draftedByStaffKey).id,
        deliveryChannel: p.deliveredAt ? ("portal" as const) : null,
      })),
    );
  }

  const consentsBuilt = buildConsents(roster, bundles, pwnsBuilt, {
    primaryGuardianIdByStudent,
  });
  if (consentsBuilt.length > 0) {
    await db.insert(consentRecords).values(
      consentsBuilt.map((c) => ({
        id: c.id,
        tenantId,
        studentId: c.studentId,
        consentingPartyPersonId: c.consentingPartyGuardianId,
        consentingPartyKind: c.consentingPartyKind,
        consentType: c.consentType,
        legalBasis: c.legalBasis,
        status: c.status,
        requestedAt: c.requestedAt,
        effectiveAt: c.effectiveAt,
        revokedAt: c.revokedAt,
        precedingPwnId: c.precedingPwnId,
      })),
    );
  }

  const meetingsBuilt = buildMeetings(roster, bundles);
  if (meetingsBuilt.length > 0) {
    await db.insert(meetings).values(
      meetingsBuilt.map((m) => ({
        id: m.id,
        tenantId,
        studentId: m.studentId,
        meetingType: m.meetingType,
        subtype: m.subtype,
        scheduledAt: m.scheduledAt,
        heldAt: m.heldAt,
        organizerPersonId: staffByKey(m.organizerStaffKey).id,
        participants: (m.participants ?? [])
          .map((p) => {
            const personId = p.staffKey
              ? staffByKey(p.staffKey).id
              : p.guardianForStudentId
                ? primaryGuardianIdByStudent.get(p.guardianForStudentId)
                : null;
            return personId ? { personId, role: p.role } : null;
          })
          .filter((p): p is { personId: string; role: string | undefined } => p != null),
      })),
    );
  }

  // ── 9. Operations (notices, sessions, measurements, deliveries) ─────
  const noticesBuilt = buildImplementationNotices(roster, bundles);
  if (noticesBuilt.length > 0) {
    await db.insert(implementationNotices).values(
      noticesBuilt.map((n) => ({
        id: n.id,
        tenantId,
        iepVersionId: n.iepVersionId,
        recipientPersonId: staffByKey(n.recipientStaffKey).id,
        responsibilityRef: n.responsibilityRef,
        channel: "in_app" as const,
        status: n.status,
        deliveredAt: n.deliveredAt,
        acknowledgedAt: n.acknowledgedAt,
        failureReason: n.failureReason,
      })),
    );
  }

  const sessionsBuilt = buildServiceSessions(roster, bundles);
  if (sessionsBuilt.length > 0) {
    // Batch — 6 weeks × ~70 students × multiple services can exceed 2k rows.
    for (let i = 0; i < sessionsBuilt.length; i += 500) {
      const slice = sessionsBuilt.slice(i, i + 500);
      await db.insert(serviceSessions).values(
        slice.map((s) => ({
          id: s.id,
          tenantId,
          serviceId: s.serviceId,
          studentId: s.studentId,
          providerPersonId: staffByKey(s.providerStaffKey).id,
          minutesDelivered: s.minutesDelivered,
          scheduledAt: s.scheduledAt,
          deliveredAt: s.deliveredAt,
          status: s.status,
          missReason: s.missReason,
          notes: s.notes,
        })),
      );
    }
  }

  const measurementsBuilt = buildGoalMeasurements(roster, bundles);
  if (measurementsBuilt.length > 0) {
    for (let i = 0; i < measurementsBuilt.length; i += 500) {
      const slice = measurementsBuilt.slice(i, i + 500);
      await db.insert(goalMeasurements).values(
        slice.map((m) => ({
          id: m.id,
          tenantId,
          goalId: m.goalId,
          capturedAt: m.capturedAt,
          value: m.value,
          rubric: m.rubric,
          capturedBy: staffByKey(m.capturedByStaffKey).id,
          notes: m.notes || null,
        })),
      );
    }
  }

  const deliveriesBuilt = buildSupportDeliveries(roster, bundles);
  if (deliveriesBuilt.length > 0) {
    for (let i = 0; i < deliveriesBuilt.length; i += 500) {
      const slice = deliveriesBuilt.slice(i, i + 500);
      await db.insert(evidenceItems).values(
        slice.map((d) => ({
          id: d.id,
          tenantId,
          studentId: d.studentId,
          iepVersionId: d.iepVersionId,
          supportId: d.supportId,
          capturedBy: staffByKey(d.capturedByStaffKey).id,
          capturedAt: d.capturedAt,
          artifactType: "support_delivery",
          summary: d.summary,
          metadata: { state: d.state },
        })),
      );
    }
  }

  // ── 10. Discipline + IAES + Restraint + 504 + Records ────────────────
  const disciplineBuilt = buildDisciplineIncidents(roster);
  if (disciplineBuilt.length > 0) {
    await db.insert(disciplineIncidents).values(
      disciplineBuilt.map((d) => ({
        id: d.id,
        tenantId,
        studentId: d.studentId,
        schoolYear: d.schoolYear,
        incidentDate: d.incidentDate.toISOString().slice(0, 10),
        durationSchoolDays: d.durationSchoolDays,
        reason: d.reason,
        reasonDescription: d.reasonDescription,
        placementState: d.placementState,
        similarBehaviorFlag: d.similarBehaviorFlag,
        similarCircumstancesFlag: d.similarCircumstancesFlag,
        proximityBucket: d.proximityBucket,
        servicesProvidedFromDay11: d.servicesProvidedFromDay11,
      })),
    );
  }

  const mdrsBuilt = buildManifestationDeterminations(roster);
  if (mdrsBuilt.length > 0) {
    await db.insert(manifestationDeterminations).values(
      mdrsBuilt.map((m) => ({
        id: m.id,
        tenantId,
        studentId: m.studentId,
        placementChangeDecisionAt: m.placementChangeDecisionAt.toISOString().slice(0, 10),
        deadlineAt: m.deadlineAt.toISOString().slice(0, 10),
        heldAt: m.heldAt?.toISOString().slice(0, 10) ?? null,
        outcome: m.outcome,
        rationale: m.rationale,
        fbaConducted: m.fbaConducted,
        bipReviewed: m.bipReviewed,
      })),
    );
  }

  const iaesBuilt = buildIaesPlacements(roster);
  if (iaesBuilt.length > 0) {
    await db.insert(iaesPlacements).values(
      iaesBuilt.map((p) => ({
        id: p.id,
        tenantId,
        studentId: p.studentId,
        specialCircumstance: p.specialCircumstance,
        startDate: p.startDate.toISOString().slice(0, 10),
        endDate: p.endDate.toISOString().slice(0, 10),
        actualEndDate: p.actualEndDate?.toISOString().slice(0, 10) ?? null,
        servicesProvided: p.servicesProvided,
        appealFiledAt: p.appealFiledAt?.toISOString().slice(0, 10) ?? null,
        stayPutActive: p.stayPutActive,
        hearingDecisionAt: p.hearingDecisionAt?.toISOString().slice(0, 10) ?? null,
      })),
    );
  }

  const restraintBuilt = buildRestraintIncidents(roster);
  if (restraintBuilt.length > 0) {
    await db.insert(restraintIncidents).values(
      restraintBuilt.map((r) => ({
        id: r.id,
        tenantId,
        studentId: r.studentId,
        occurredAt: r.occurredAt,
        description: r.description,
        appliedByPersonId: staffByKey(r.appliedByStaffKey).id,
        parentNotifiedAt: r.parentNotifiedAt,
        teaFormatDocumented: r.teaFormatDocumented,
        teaFormatDocumentedAt: r.teaFormatDocumentedAt,
      })),
    );
  }

  const plans504 = buildSection504Plans(roster, primaryGuardianIdByStudent);
  if (plans504.length > 0) {
    await db.insert(section504Plans).values(
      plans504.map((p) => ({
        id: p.id,
        tenantId,
        studentId: p.studentId,
        handicapBasis: p.handicapBasis,
        majorLifeActivityLimited: p.majorLifeActivityLimited,
        accommodations: p.accommodations,
        placementCommittee: p.placementCommittee,
        effectiveAt: p.effectiveAt.toISOString().slice(0, 10),
        nextReevaluationDueAt: p.nextReevaluationDueAt.toISOString().slice(0, 10),
        nextAnnualReviewAt: p.nextAnnualReviewAt.toISOString().slice(0, 10),
        coordinatorPersonId: staffByKey(p.coordinatorStaffKey).id,
      })),
    );
  }

  const recordsBuilt = buildRecordsRequests(roster, primaryGuardianIdByStudent);
  if (recordsBuilt.length > 0) {
    await db.insert(recordsRequests).values(
      recordsBuilt.map((r) => ({
        id: r.id,
        tenantId,
        studentId: r.studentId,
        requestingPartyPersonId:
          r.requestingPartyGuardianId ?? staffByKey("parent_liaison_velasquez").id,
        status: r.status,
        requestedAt: r.requestedAt,
        requestedRecords: r.requestedRecords,
        responseDueAt: r.responseDueAt,
        respondedAt: r.respondedAt,
        responseRecordsRef: r.responseRecordsRef,
      })),
    );
  }

  // ── 11. Sample comm thread + message ────────────────────────────────
  const firstFamiliedStudent = bundles[0];
  if (firstFamiliedStudent) {
    const threadId = id();
    await db.insert(communicationThreads).values({
      id: threadId,
      tenantId,
      studentId: firstFamiliedStudent.studentId,
      subject: "Reading-goal probe — this week",
      createdBy: staffByKey(firstFamiliedStudent.caseManagerStaffKey).id,
      privacyTier: "family_visible",
    });
    await db.insert(messages).values({
      id: id(),
      tenantId,
      threadId,
      senderPersonId: staffByKey(firstFamiliedStudent.caseManagerStaffKey).id,
      body: `Hi — strong week on the reading goal: three probes at 95+ WCPM with prosody score 3. Annual target is 110. Let me know if you'd like to talk. — ${staffByKey(firstFamiliedStudent.caseManagerStaffKey).displayName.split(" ")[0]}`,
    });
  }

  // ── 12. Graph edges projection ───────────────────────────────────────
  type EdgeInsert = typeof graphEdges.$inferInsert;
  const edgeRows: EdgeInsert[] = [];
  const pushEdge = (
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

  // HAS_ROLE + SCOPED_TO
  for (const s of STAFF_SEEDS) {
    const scope = orgIdForStaff(s.homeSchool);
    pushEdge("HAS_ROLE", "person", s.id, "org_unit", scope, { sourceBasis: "sis" });
    pushEdge("SCOPED_TO", "person", s.id, "org_unit", scope, { sourceBasis: "sis" });
  }

  // IS_LEGAL_PARTY_FOR — one row per (guardian × student) with party_type
  // qualifier in metadata + temporal validity.
  for (const f of families) {
    pushEdge("IS_LEGAL_PARTY_FOR", "person", f.guardian.id, "student", f.studentId, {
      sourceBasis: "sis",
      startAt: f.legalPartySince,
      endAt: f.legalPartyEndedAt ?? null,
      metadata: { partyType: f.guardian.partyType, notes: f.notes },
    });
  }

  // TEACHES (teacher → section)
  for (const sec of SECTION_SEEDS) {
    pushEdge("TEACHES", "person", staffByKey(sec.teacherKey).id, "section", sec.id, {
      sourceBasis: "sis",
    });
  }

  // ENROLLED_IN
  for (const e of enrollmentRows) {
    pushEdge("ENROLLED_IN", "student", e.studentId, "section", e.sectionId, {
      sourceBasis: "sis",
    });
  }

  // CASE_MANAGES + HAS_ACTIVE_IEP + CONTAINS + RESPONSIBLE_FOR +
  // PROVIDES_SERVICE_TO + MUST_BE_INFORMED_OF
  for (const b of bundles) {
    pushEdge("CASE_MANAGES", "person", staffByKey(b.caseManagerStaffKey).id, "student", b.studentId, {
      sourceBasis: "iep",
    });
    pushEdge("HAS_ACTIVE_IEP", "student", b.studentId, "iep_version", b.iepVersionId, {
      sourceBasis: "iep",
    });
    const informed = new Set<string>([b.caseManagerStaffKey]);
    for (const g of b.goals) {
      pushEdge("CONTAINS", "iep_version", b.iepVersionId, "goal", g.id, { sourceBasis: "iep" });
    }
    for (const s of b.supports) {
      pushEdge("CONTAINS", "iep_version", b.iepVersionId, "support", s.id, { sourceBasis: "iep" });
      pushEdge("RESPONSIBLE_FOR", "person", staffByKey(s.responsibleStaffKey).id, "support", s.id, {
        sourceBasis: "iep",
        sourceRef: `iep_version:${b.iepVersionId}`,
      });
      informed.add(s.responsibleStaffKey);
    }
    for (const sv of b.services) {
      pushEdge("CONTAINS", "iep_version", b.iepVersionId, "service_plan", sv.id, {
        sourceBasis: "iep",
      });
      pushEdge("RESPONSIBLE_FOR", "person", staffByKey(sv.providerStaffKey).id, "service_plan", sv.id, {
        sourceBasis: "iep",
        sourceRef: `iep_version:${b.iepVersionId}`,
      });
      pushEdge("PROVIDES_SERVICE_TO", "person", staffByKey(sv.providerStaffKey).id, "student", b.studentId, {
        sourceBasis: "iep",
      });
      informed.add(sv.providerStaffKey);
    }
    for (const key of informed) {
      pushEdge("MUST_BE_INFORMED_OF", "person", staffByKey(key).id, "iep_version", b.iepVersionId, {
        sourceBasis: "iep",
      });
    }
  }

  for (let i = 0; i < edgeRows.length; i += 500) {
    await db.insert(graphEdges).values(edgeRows.slice(i, i + 500));
  }

  // ── 13. Domain event marker ──────────────────────────────────────────
  await db.insert(domainEvents).values({
    id: id(),
    tenantId,
    eventType: "tenant.seeded",
    aggregateKind: "person",
    aggregateId: staffByKey("supt_washington").id,
    payload: {
      note: "Cedar Falls ISD demo seed — 6 schools, 120 students, 25 scenarios",
      scriptVersion: 2,
    },
  });

  // ── 14. Snapshot ─────────────────────────────────────────────────────
  const counts = {
    persons: STAFF_SEEDS.length + guardianRowsToInsert.length,
    students: roster.length,
    sections: SECTION_SEEDS.length,
    enrollments: enrollmentRows.length,
    families: families.length,
    ...countIepRows(bundles),
    evaluations: evaluationsBuilt.length,
    pwns: pwnsBuilt.length,
    consents: consentsBuilt.length,
    meetings: meetingsBuilt.length,
    implementationNotices: noticesBuilt.length,
    serviceSessions: sessionsBuilt.length,
    goalMeasurements: measurementsBuilt.length,
    supportDeliveries: deliveriesBuilt.length,
    disciplineIncidents: disciplineBuilt.length,
    manifestationDeterminations: mdrsBuilt.length,
    iaesPlacements: iaesBuilt.length,
    restraintIncidents: restraintBuilt.length,
    section504Plans: plans504.length,
    recordsRequests: recordsBuilt.length,
    graphEdges: edgeRows.length,
  };

  const snapshot = {
    tenantId,
    district: { id: districtId, name: DISTRICT_NAME, slug: DISTRICT_SLUG },
    schools: SCHOOL_KEYS.map((key) => ({
      key,
      id: schoolIdByKey.get(key),
      name: SCHOOL_META[key].name,
      type: SCHOOL_META[key].type,
    })),
    staff: STAFF_SEEDS.map((s) => ({
      key: s.key,
      id: s.id,
      displayName: s.displayName,
      role: s.role,
    })),
    /** Named-scenario quick-reference so demo scripts can `find` a student
     *  without scrolling. */
    namedScenarios: NAMED_STUDENTS.map((s) => ({
      id: s.id,
      legalName: s.legalName,
      preferredName: s.preferredName,
      gradeLevel: s.gradeLevel,
      school: s.homeSchool,
      eligibility: s.eligibility,
      scenario: s.scenario,
    })),
    counts,
    seededAt: new Date().toISOString(),
  };
  writeFileSync(
    join(process.cwd(), "src/db/seed-snapshot.json"),
    JSON.stringify(snapshot, null, 2),
  );

  DEBUG("seed", "complete", () => counts as Record<string, unknown>);
  console.log("✓ Cedar Falls ISD seed complete");
  console.log(counts);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("seed failed:", err);
    process.exit(1);
  });
