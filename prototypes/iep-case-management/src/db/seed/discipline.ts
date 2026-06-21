/**
 * Discipline + §504 + records-request data.
 *
 * One scenario student each for: cumulative-removal warning (Marcus J.),
 * cumulative-removal breach with overdue MDR (Tyler Brooks), IAES + stay-put
 * (Devon Reed), restraint with overdue written notice (Jordan Hayes), and a
 * historical no-manifestation outcome (Tony Vasquez). 504 plans for the
 * 504-only filler students. A couple of records requests in flight to
 * populate /family/records.
 */

import type { StudentSeed } from "./types";
import { daysAgo, id, stableId } from "./types";

export interface DisciplineIncidentSeed {
  id: string;
  studentId: string;
  schoolYear: string;
  incidentDate: Date;
  durationSchoolDays: number;
  reason:
    | "behavioral_infraction"
    | "weapon"
    | "drugs"
    | "serious_bodily_injury"
    | "code_of_conduct_violation"
    | "other";
  reasonDescription: string;
  placementState:
    | "regular_placement"
    | "removed_short_term"
    | "tracking_with_services"
    | "iaes_placement"
    | "stay_put_in_iaes"
    | "returned_to_placement"
    | "alternative_setting";
  similarBehaviorFlag: boolean;
  similarCircumstancesFlag: boolean;
  proximityBucket: string | null;
  servicesProvidedFromDay11: boolean;
}

export interface ManifestationDeterminationSeed {
  id: string;
  studentId: string;
  placementChangeDecisionAt: Date;
  deadlineAt: Date;
  heldAt: Date | null;
  outcome: "yes_manifestation" | "no_manifestation" | "pending";
  rationale: string | null;
  fbaConducted: boolean;
  bipReviewed: boolean;
}

export interface IaesPlacementSeed {
  id: string;
  studentId: string;
  specialCircumstance: "weapon" | "drugs" | "serious_bodily_injury";
  startDate: Date;
  endDate: Date;
  actualEndDate: Date | null;
  servicesProvided: Array<{ serviceType: string; minutesPerWeek: number }>;
  appealFiledAt: Date | null;
  stayPutActive: boolean;
  hearingDecisionAt: Date | null;
}

export interface RestraintIncidentSeed {
  id: string;
  studentId: string;
  occurredAt: Date;
  description: string;
  appliedByStaffKey: string;
  parentNotifiedAt: Date | null;
  teaFormatDocumented: boolean;
  teaFormatDocumentedAt: Date | null;
}

export interface Section504PlanSeed {
  id: string;
  studentId: string;
  handicapBasis: string;
  majorLifeActivityLimited: string;
  accommodations: Array<{ description: string; setting?: string; frequency?: string }>;
  placementCommittee: Array<{ personId: string; role?: string }>;
  effectiveAt: Date;
  nextReevaluationDueAt: Date;
  nextAnnualReviewAt: Date;
  coordinatorStaffKey: string;
}

export interface RecordsRequestSeed {
  id: string;
  studentId: string;
  requestingPartyGuardianId: string | null;
  status: "received" | "producing" | "delivered" | "explanation_provided" | "closed";
  requestedAt: Date;
  requestedRecords: { scope: string; description?: string };
  responseDueAt: Date | null;
  respondedAt: Date | null;
  responseRecordsRef: string | null;
}

const SCHOOL_YEAR = "2025-2026";

export function buildDisciplineIncidents(roster: StudentSeed[]): DisciplineIncidentSeed[] {
  const out: DisciplineIncidentSeed[] = [];
  for (const student of roster) {
    switch (student.scenario) {
      case "removal_approaching":
        // 4 short-term removals totaling 8 cumulative school days — band amber.
        for (let i = 0; i < 4; i++) {
          out.push({
            id: stableId("discipline_incidents", `${student.legalName}:approaching:${i}`),
            studentId: student.id,
            schoolYear: SCHOOL_YEAR,
            incidentDate: daysAgo(60 - i * 14),
            durationSchoolDays: 2,
            reason: "behavioral_infraction",
            reasonDescription:
              "Disrupting class — refused to follow redirection; escalated when prompted by teacher. Brief removal from classroom.",
            placementState: "removed_short_term",
            similarBehaviorFlag: i > 0,
            similarCircumstancesFlag: i > 1,
            proximityBucket: i === 3 ? "within_30_days" : "within_90_days",
            servicesProvidedFromDay11: false,
          });
        }
        break;
      case "removal_threshold_breach":
        // 5 removals = 12 cumulative days — MDR overdue by 2 school days.
        for (let i = 0; i < 5; i++) {
          out.push({
            id: stableId("discipline_incidents", `${student.legalName}:threshold:${i}`),
            studentId: student.id,
            schoolYear: SCHOOL_YEAR,
            incidentDate: daysAgo(40 - i * 7),
            durationSchoolDays: i < 4 ? 2 : 4,
            reason: i === 4 ? "code_of_conduct_violation" : "behavioral_infraction",
            reasonDescription:
              i === 4
                ? "Verbal altercation with staff member in cafeteria; placement-change decision made by campus admin."
                : "Repeated disruption + refusal to comply with redirection.",
            placementState: i === 4 ? "tracking_with_services" : "removed_short_term",
            similarBehaviorFlag: true,
            similarCircumstancesFlag: i > 2,
            proximityBucket: "within_30_days",
            servicesProvidedFromDay11: i === 4,
          });
        }
        break;
      case "iaes_drug_offense":
        // Single drug-possession incident → IAES placement.
        out.push({
          id: stableId("discipline_incidents", `${student.legalName}:iaes_drug`),
          studentId: student.id,
          schoolYear: SCHOOL_YEAR,
          incidentDate: daysAgo(11),
          durationSchoolDays: 45,
          reason: "drugs",
          reasonDescription:
            "Possession of controlled substance on school grounds confirmed by SRO incident report. Student transported to Bridgewater Alternative under §300.530(g).",
          placementState: "stay_put_in_iaes",
          similarBehaviorFlag: false,
          similarCircumstancesFlag: false,
          proximityBucket: "within_30_days",
          servicesProvidedFromDay11: true,
        });
        break;
      case "mdr_no_manifestation_expelled":
        // Historical: MDR found no manifestation; student expelled. Two prior
        // incidents in the lead-up.
        out.push({
          id: stableId("discipline_incidents", `${student.legalName}:no_manifest:1`),
          studentId: student.id,
          schoolYear: SCHOOL_YEAR,
          incidentDate: daysAgo(90),
          durationSchoolDays: 3,
          reason: "behavioral_infraction",
          reasonDescription: "Verbal altercation with peer; minor injury.",
          placementState: "removed_short_term",
          similarBehaviorFlag: false,
          similarCircumstancesFlag: false,
          proximityBucket: "within_90_days",
          servicesProvidedFromDay11: false,
        });
        out.push({
          id: stableId("discipline_incidents", `${student.legalName}:no_manifest:2`),
          studentId: student.id,
          schoolYear: SCHOOL_YEAR,
          incidentDate: daysAgo(75),
          durationSchoolDays: 10,
          reason: "serious_bodily_injury",
          reasonDescription:
            "Physical altercation with classmate resulting in observable injury; placement-change recommended.",
          placementState: "tracking_with_services",
          similarBehaviorFlag: true,
          similarCircumstancesFlag: true,
          proximityBucket: "within_30_days",
          servicesProvidedFromDay11: true,
        });
        break;
    }
  }
  return out;
}

export function buildManifestationDeterminations(roster: StudentSeed[]): ManifestationDeterminationSeed[] {
  const out: ManifestationDeterminationSeed[] = [];
  for (const student of roster) {
    switch (student.scenario) {
      case "removal_threshold_breach":
        // Decision made 12 school days (≈17 calendar) ago → MDR was due in 10
        // school days (~14 calendar). It's overdue by 3 calendar days.
        out.push({
          id: stableId("manifestation_determinations", `${student.legalName}:threshold`),
          studentId: student.id,
          placementChangeDecisionAt: daysAgo(17),
          deadlineAt: daysAgo(3),
          heldAt: null,
          outcome: "pending",
          rationale: null,
          fbaConducted: false,
          bipReviewed: false,
        });
        break;
      case "mdr_no_manifestation_expelled":
        // Historical: MDR held, outcome no-manifestation.
        out.push({
          id: stableId("manifestation_determinations", `${student.legalName}:no_manifest`),
          studentId: student.id,
          placementChangeDecisionAt: daysAgo(70),
          deadlineAt: daysAgo(56),
          heldAt: daysAgo(62),
          outcome: "no_manifestation",
          rationale:
            "After review of the IEP, behavior support plan, and the incident facts, the team determined the conduct was not caused by, or a direct result of, the student's disability. The conduct was also not a direct result of the LEA's failure to implement the IEP. Student is subject to standard code-of-conduct consequences.",
          fbaConducted: true,
          bipReviewed: true,
        });
        break;
    }
  }
  return out;
}

export function buildIaesPlacements(roster: StudentSeed[]): IaesPlacementSeed[] {
  const out: IaesPlacementSeed[] = [];
  for (const student of roster) {
    if (student.scenario === "iaes_drug_offense") {
      out.push({
        id: stableId("iaes_placements", `${student.legalName}:drugs`),
        studentId: student.id,
        specialCircumstance: "drugs",
        startDate: daysAgo(11),
        endDate: daysAgo(11 - 45),
        actualEndDate: null,
        servicesProvided: [
          { serviceType: "special_education", minutesPerWeek: 600 },
          { serviceType: "counseling", minutesPerWeek: 60 },
        ],
        appealFiledAt: daysAgo(8),
        stayPutActive: true,
        hearingDecisionAt: null,
      });
    }
  }
  return out;
}

export function buildRestraintIncidents(roster: StudentSeed[]): RestraintIncidentSeed[] {
  const out: RestraintIncidentSeed[] = [];
  for (const student of roster) {
    if (student.scenario === "restraint_notice_overdue") {
      out.push({
        id: stableId("restraint_incidents", `${student.legalName}:notice_overdue`),
        studentId: student.id,
        occurredAt: daysAgo(2),
        description:
          "Two-staff seated escort restraint applied for 90 seconds after student began throwing chairs in classroom. Released when student returned to baseline. Witnessed by Ms. Robinson and Mr. Khan. Verbal parent notification by phone at 14:32 on day of incident; written TEA-format documentation pending.",
        appliedByStaffKey: "sped_robinson",
        parentNotifiedAt: daysAgo(2),
        teaFormatDocumented: false,
        teaFormatDocumentedAt: null,
      });
    }
  }
  return out;
}

export function buildSection504Plans(
  roster: StudentSeed[],
  primaryGuardianIdByStudent: Map<string, string>,
): Section504PlanSeed[] {
  const out: Section504PlanSeed[] = [];
  for (const student of roster) {
    if (student.eligibility !== "section_504") continue;

    let handicapBasis = "Attention-deficit / hyperactivity disorder";
    let majorLifeActivity = "Concentrating and learning";
    if (student.primaryDisability === "504_anxiety") {
      handicapBasis = "Generalized anxiety disorder, diagnosed by community physician";
      majorLifeActivity = "Concentrating, sleeping, and interacting with peers";
    } else if (student.primaryDisability === "504_chronic_medical") {
      handicapBasis = "Type-1 diabetes — endocrine disorder";
      majorLifeActivity = "Major bodily function (endocrine)";
    }

    out.push({
      id: stableId("section_504_plans", student.legalName),
      studentId: student.id,
      handicapBasis,
      majorLifeActivityLimited: majorLifeActivity,
      accommodations: [
        { description: "Extended time (1.5x) on assessments lasting > 30 min.", setting: "all", frequency: "as needed" },
        { description: "Preferential seating in low-distraction area.", setting: "all classrooms", frequency: "continuous" },
        { description: "Permission to leave class without a pass for medication / restroom.", setting: "all classrooms", frequency: "as needed" },
      ],
      placementCommittee: [],
      effectiveAt: daysAgo(120),
      nextReevaluationDueAt: addDays(daysAgo(120), 365 * 3),
      nextAnnualReviewAt: addDays(daysAgo(120), 365),
      coordinatorStaffKey: "section_504_coord_huang",
    });
  }
  return out;
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

export function buildRecordsRequests(
  roster: StudentSeed[],
  primaryGuardianIdByStudent: Map<string, string>,
): RecordsRequestSeed[] {
  const out: RecordsRequestSeed[] = [];
  // A handful of demo requests across personas.
  const targets = roster
    .filter((s) => ["foster_split_consent", "divorced_parents_both_legal", "graduating_senior", "consent_refused_cessation"].includes(s.scenario))
    .slice(0, 4);

  targets.forEach((student, i) => {
    const guardianId = primaryGuardianIdByStudent.get(student.id) ?? null;
    const requestedAt = daysAgo(20 - i * 5);
    const responseDue = addDays(requestedAt, 45);
    const isOverdue = i === 0; // foster_split case — overdue records request
    out.push({
      id: stableId("records_requests", `${student.legalName}:${i}`),
      studentId: student.id,
      requestingPartyGuardianId: guardianId,
      status: isOverdue ? "received" : i % 2 === 0 ? "producing" : "delivered",
      requestedAt,
      requestedRecords: {
        scope: i === 0 ? "Full educational records (cumulative folder)" : i === 1 ? "Evaluation reports + IEP versions" : "Discipline records",
        description: i === 1 ? "Needed for outside private-evaluation appointment Dec 12." : undefined,
      },
      responseDueAt: responseDue,
      respondedAt: i % 2 === 1 ? daysAgo(2) : null,
      responseRecordsRef: i % 2 === 1 ? `records:packet:${student.id}` : null,
    });
  });
  return out;
}
