/**
 * Build the legal-process timeline for every student:
 *
 *  • Evaluations — child-find students get an FIIE in flight with calibrated
 *    school-day countdowns (47 overdue / 44 amber / 38 warning / 32 info).
 *  • PWNs — drafts, deliveries, acknowledgments. The Devontae case has 4
 *    drafted-but-undelivered notices; Spanish-mandatory family has English
 *    notice with no translation timestamp; consent-refused triggers a
 *    cessation-of-services PWN.
 *  • Consents — initial-eval requests in various states (received / refused /
 *    awaiting response / no-response-after-effort).
 *  • Meetings — annual ARDs (held / scheduled / overdue), one MDR, one
 *    transition.
 */

import type { ScenarioTag, StudentSeed } from "./types";
import { daysAgo, daysFromNow, id, monthsAgo, stableId, TODAY } from "./types";
import type { IepBundle } from "./ieps";
import {
  PWN_PROPOSE_INITIAL_EVAL,
  PWN_PROPOSE_INITIAL_SERVICES,
  PWN_PROPOSE_PLACEMENT_CHANGE,
  PWN_REFUSE_PARENT_REQUESTED_SERVICE,
  type PwnTemplate,
} from "./templates";

export interface EvaluationSeed {
  id: string;
  studentId: string;
  studentLegalName: string;
  evaluationType: "initial_fie" | "reevaluation" | "section_504_evaluation";
  state: "consent_pending" | "in_progress" | "report_drafted" | "report_finalized" | "eligibility_determined";
  consentReceivedAt: Date | null;
  reportDueAt: Date | null;
  reportFinalizedAt: Date | null;
  conductedByStaffKey: string;
  assessments: Array<{ kind: string; instrument: string; conductedAt: string }>;
  /** True for the FIIE-clock-red case so admin can see hearing-risk callout. */
  hearingRisk?: boolean;
}

export interface PwnSeed {
  id: string;
  studentId: string;
  triggerEvent:
    | "propose_initiate"
    | "propose_change"
    | "refuse_initiate"
    | "refuse_change";
  triggerScope: "identification" | "evaluation" | "placement" | "fape_provision";
  status: "drafted" | "delivered" | "acknowledged" | "unacknowledged_after_window";
  actionDescription: string;
  rationale: string;
  evaluationBasis: PwnTemplate["evaluationBasis"];
  proceduralSafeguardsStatement: string;
  parentAssistanceSources: string;
  optionsConsidered: PwnTemplate["optionsConsidered"];
  otherRelevantFactors: string | null;
  parentLanguage: "en" | "es" | "vi";
  translatedAt: Date | null;
  deliveredAt: Date | null;
  acknowledgedAt: Date | null;
  proposedEffectiveDate: Date | null;
  draftedByStaffKey: string;
}

export interface ConsentSeed {
  id: string;
  studentId: string;
  consentingPartyGuardianId: string | null;
  consentingPartyKind: "parent" | "guardian" | "self_student" | "agency";
  consentType:
    | "initial_evaluation"
    | "initial_services"
    | "reevaluation"
    | "amendment_without_meeting"
    | "meeting_participation"
    | "records_release"
    | "outside_agency_participation";
  status:
    | "requested"
    | "received"
    | "refused"
    | "revoked"
    | "expired"
    | "not_required_exception"
    | "nonresponse_after_reasonable_effort";
  requestedAt: Date;
  effectiveAt: Date | null;
  revokedAt: Date | null;
  precedingPwnId: string | null;
  legalBasis: string;
}

export interface MeetingSeed {
  id: string;
  studentId: string;
  meetingType: "initial" | "annual_review" | "amendment" | "reevaluation" | "placement" | "transition";
  subtype:
    | "initial_post_fie"
    | "annual"
    | "amendment_without_meeting"
    | "manifestation_determination"
    | "reevaluation"
    | "transition"
    | "dismissal_exit"
    | "interim_revision";
  scheduledAt: Date | null;
  heldAt: Date | null;
  organizerStaffKey: string;
  /**
   * Optional pre-populated participants. Each entry references a staff key
   * (or "parent" with a guardian id pulled at insert time); resolved to a
   * person uuid by the seed insert site.
   */
  participants?: Array<{ staffKey?: string; guardianForStudentId?: string; role?: string }>;
}

export interface ReedSeed {
  id: string;
  studentId: string;
  evaluationId: string | null;
  conductedAt: Date;
  attendees: Array<{ personId: string; role?: string }>;
  additionalAssessmentsNeeded: boolean;
  rationale: string | null;
  parentInformedOfRightToRequestAt: Date | null;
}

interface FamilyGuardianLookup {
  /** Primary guardian person id for a student, used as consenting party. */
  primaryGuardianIdByStudent: Map<string, string>;
}

/**
 * Build evaluations — one per child-find scenario student, one triennial.
 */
export function buildEvaluations(roster: StudentSeed[]): EvaluationSeed[] {
  const out: EvaluationSeed[] = [];

  for (const student of roster) {
    const cfg = evaluationConfigFor(student);
    if (!cfg) continue;
    out.push({
      id: stableId("evaluations", `${student.legalName}:${cfg.evaluationType}`),
      studentId: student.id,
      studentLegalName: student.legalName,
      evaluationType: cfg.evaluationType,
      state: cfg.state,
      consentReceivedAt: cfg.consentReceivedAt,
      reportDueAt: cfg.reportDueAt,
      reportFinalizedAt: cfg.reportFinalizedAt,
      conductedByStaffKey: cfg.conductedByStaffKey,
      assessments: cfg.assessments,
      hearingRisk: cfg.hearingRisk,
    });
  }
  return out;
}

function evaluationConfigFor(student: StudentSeed):
  | (Omit<EvaluationSeed, "id" | "studentId" | "studentLegalName">)
  | null {
  // Consent received ~45 calendar days = ~32 school days back puts us at
  // various points on the FIIE clock depending on scenario.
  const schoolDayApprox = (days: number) => daysAgo(Math.round(days * 1.4));

  switch (student.scenario) {
    case "fiie_clock_red":
      return {
        evaluationType: "initial_fie",
        state: "in_progress",
        consentReceivedAt: schoolDayApprox(47),
        reportDueAt: daysAgo(2),
        reportFinalizedAt: null,
        conductedByStaffKey: "lssp_kim",
        assessments: [
          { kind: "psychological", instrument: "WISC-V", conductedAt: schoolDayApprox(38).toISOString().slice(0, 10) },
          { kind: "academic", instrument: "WJ-IV ACH", conductedAt: schoolDayApprox(30).toISOString().slice(0, 10) },
        ],
        hearingRisk: true,
      };
    case "fiie_clock_amber":
      return {
        evaluationType: "initial_fie",
        state: "in_progress",
        consentReceivedAt: schoolDayApprox(44),
        reportDueAt: daysFromNow(1),
        reportFinalizedAt: null,
        conductedByStaffKey: "lssp_chavez",
        assessments: [
          { kind: "psychological", instrument: "WISC-V", conductedAt: schoolDayApprox(35).toISOString().slice(0, 10) },
        ],
      };
    case "fiie_clock_warning":
      return {
        evaluationType: "initial_fie",
        state: "in_progress",
        consentReceivedAt: schoolDayApprox(38),
        reportDueAt: daysFromNow(7),
        reportFinalizedAt: null,
        conductedByStaffKey: "lssp_kim",
        assessments: [],
      };
    case "fiie_clock_info":
      return {
        evaluationType: "initial_fie",
        state: "in_progress",
        consentReceivedAt: schoolDayApprox(32),
        reportDueAt: daysFromNow(13),
        reportFinalizedAt: null,
        conductedByStaffKey: "diagnostician_palmer",
        assessments: [],
      };
    case "consent_no_response":
      // Consent requested but no response — evaluation hasn't started.
      return {
        evaluationType: "reevaluation",
        state: "consent_pending",
        consentReceivedAt: null,
        reportDueAt: null,
        reportFinalizedAt: null,
        conductedByStaffKey: "lssp_kim",
        assessments: [],
      };
    case "triennial_due_soon":
      // Reevaluation due in ~60 days.
      return {
        evaluationType: "reevaluation",
        state: "consent_pending",
        consentReceivedAt: null,
        reportDueAt: daysFromNow(60),
        reportFinalizedAt: null,
        conductedByStaffKey: "diagnostician_palmer",
        assessments: [],
      };
    case "kindergarten_initial":
      // Recently-finalized FIIE for a K student.
      return {
        evaluationType: "initial_fie",
        state: "eligibility_determined",
        consentReceivedAt: monthsAgo(3),
        reportDueAt: monthsAgo(1),
        reportFinalizedAt: daysAgo(40),
        conductedByStaffKey: "diagnostician_palmer",
        assessments: [
          { kind: "developmental", instrument: "BDI-2", conductedAt: monthsAgo(2).toISOString().slice(0, 10) },
        ],
      };
    default:
      return null;
  }
}

/**
 * Build PWN drafts/deliveries. Devontae has 4 unsent drafts. Spanish-mandatory
 * family has an English-only PWN with no translatedAt. Consent-refused
 * triggers a cessation PWN.
 */
export function buildPwns(
  roster: StudentSeed[],
  bundles: IepBundle[],
): PwnSeed[] {
  const out: PwnSeed[] = [];
  const bundleByStudent = new Map(bundles.map((b) => [b.studentId, b]));

  for (const student of roster) {
    const cms = pwnConfigsFor(student, bundleByStudent.get(student.id));
    for (const cfg of cms) out.push(cfg);
  }
  return out;
}

function pwnConfigsFor(student: StudentSeed, bundle: IepBundle | undefined): PwnSeed[] {
  const out: PwnSeed[] = [];
  const cmStaff = bundle?.caseManagerStaffKey ?? caseManagerKeyForScenario(student);

  // Most IDEA students get one historical "propose initial services" PWN that
  // landed cleanly when the IEP took effect — provides baseline signal.
  if (bundle) {
    out.push({
      id: stableId("pwns", `${student.legalName}:propose_initial_services`),
      studentId: student.id,
      triggerEvent: "propose_initiate",
      triggerScope: "fape_provision",
      status: "acknowledged",
      actionDescription: PWN_PROPOSE_INITIAL_SERVICES.actionDescription(student.preferredName),
      rationale: PWN_PROPOSE_INITIAL_SERVICES.rationale(student.preferredName),
      evaluationBasis: PWN_PROPOSE_INITIAL_SERVICES.evaluationBasis,
      proceduralSafeguardsStatement: PWN_PROPOSE_INITIAL_SERVICES.proceduralSafeguardsStatement,
      parentAssistanceSources: PWN_PROPOSE_INITIAL_SERVICES.parentAssistanceSources,
      optionsConsidered: PWN_PROPOSE_INITIAL_SERVICES.optionsConsidered,
      otherRelevantFactors: null,
      parentLanguage: student.primaryLanguage,
      translatedAt:
        student.primaryLanguage !== "en" ? daysAgo(daysSinceEffective(bundle) - 1) : null,
      deliveredAt: daysAgo(daysSinceEffective(bundle) - 2),
      acknowledgedAt: daysAgo(daysSinceEffective(bundle) - 5),
      proposedEffectiveDate: bundle.effectiveAt,
      draftedByStaffKey: cmStaff,
    });
  }

  // Scenario-driven PWNs:
  switch (student.scenario) {
    case "pwn_drafted_undelivered": {
      // 4 drafts, 5-9 days old, never delivered.
      for (let i = 0; i < 4; i++) {
        const tmpl = [PWN_PROPOSE_PLACEMENT_CHANGE, PWN_PROPOSE_INITIAL_SERVICES, PWN_REFUSE_PARENT_REQUESTED_SERVICE, PWN_PROPOSE_PLACEMENT_CHANGE][i];
        out.push(pwnFromTemplate(tmpl, student, cmStaff, {
          status: "drafted",
          deliveredAt: null,
          acknowledgedAt: null,
          translatedAt: null,
          createdDaysAgo: 5 + i,
        }));
      }
      break;
    }
    case "spanish_mandatory_no_translation": {
      // English-only PWN delivered to Spanish-mandatory family. translatedAt
      // is null → routing should flag this.
      out.push(pwnFromTemplate(PWN_PROPOSE_PLACEMENT_CHANGE, student, cmStaff, {
        status: "delivered",
        deliveredAt: daysAgo(6),
        acknowledgedAt: null,
        translatedAt: null,
        createdDaysAgo: 7,
        parentLanguage: "en", // deliberately wrong — family is es
      }));
      break;
    }
    case "consent_refused_cessation": {
      // Parent refused initial-services consent. We send a "refuse initiate"
      // PWN documenting the team's position before stopping services.
      out.push(pwnFromTemplate(
        {
          ...PWN_REFUSE_PARENT_REQUESTED_SERVICE,
          triggerEvent: "refuse_initiate",
          triggerScope: "fape_provision",
          actionDescription: (name) =>
            `Parent of ${name} has refused consent for initial special-education services. The team will not initiate special-education services. ${name} will continue receiving general-education instruction and any §504 accommodations on file.`,
          rationale: (name) =>
            `${name}'s parent submitted written refusal of consent for initial services on Oct 28 (see attached). Under 34 CFR §300.300(b)(3), the LEA may not provide special-education services without parental consent. This PWN documents the action and the parent's right to revisit at any time.`,
        },
        student,
        cmStaff,
        {
          status: "acknowledged",
          deliveredAt: daysAgo(28),
          acknowledgedAt: daysAgo(25),
          translatedAt: null,
          createdDaysAgo: 32,
        },
      ));
      break;
    }
    case "foster_split_consent": {
      // Two PWNs — one for proposed reevaluation, one for the disputed consent.
      out.push(pwnFromTemplate(PWN_PROPOSE_PLACEMENT_CHANGE, student, cmStaff, {
        status: "delivered",
        deliveredAt: daysAgo(9),
        acknowledgedAt: daysAgo(7),
        translatedAt: null,
        createdDaysAgo: 10,
      }));
      break;
    }
  }

  return out;
}

function pwnFromTemplate(
  tmpl: PwnTemplate,
  student: StudentSeed,
  cmStaff: string,
  overrides: {
    status: PwnSeed["status"];
    deliveredAt: Date | null;
    acknowledgedAt: Date | null;
    translatedAt: Date | null;
    createdDaysAgo: number;
    parentLanguage?: PwnSeed["parentLanguage"];
  },
): PwnSeed {
  return {
    id: stableId(
      "pwns",
      `${student.legalName}:${tmpl.triggerEvent}:${tmpl.triggerScope}:d${overrides.createdDaysAgo}`,
    ),
    studentId: student.id,
    triggerEvent: tmpl.triggerEvent,
    triggerScope: tmpl.triggerScope,
    status: overrides.status,
    actionDescription: tmpl.actionDescription(student.preferredName),
    rationale: tmpl.rationale(student.preferredName),
    evaluationBasis: tmpl.evaluationBasis,
    proceduralSafeguardsStatement: tmpl.proceduralSafeguardsStatement,
    parentAssistanceSources: tmpl.parentAssistanceSources,
    optionsConsidered: tmpl.optionsConsidered,
    otherRelevantFactors: tmpl.otherRelevantFactors?.(student.preferredName) ?? null,
    parentLanguage: overrides.parentLanguage ?? student.primaryLanguage,
    translatedAt: overrides.translatedAt,
    deliveredAt: overrides.deliveredAt,
    acknowledgedAt: overrides.acknowledgedAt,
    proposedEffectiveDate: null,
    draftedByStaffKey: cmStaff,
  };
}

function caseManagerKeyForScenario(student: StudentSeed): string {
  return student.caseManagerKey ?? "cm_brooks";
}

function daysSinceEffective(bundle: IepBundle): number {
  const ms = TODAY.getTime() - bundle.effectiveAt.getTime();
  return Math.floor(ms / 86400000);
}

/**
 * Build consent records. Most IDEA students have a historical
 * initial-services consent (received). Scenario students introduce the
 * exceptional states (requested / refused / no-response).
 */
export function buildConsents(
  roster: StudentSeed[],
  bundles: IepBundle[],
  pwns: PwnSeed[],
  lookup: FamilyGuardianLookup,
): ConsentSeed[] {
  const out: ConsentSeed[] = [];
  const pwnByStudent = new Map<string, PwnSeed[]>();
  for (const p of pwns) {
    const list = pwnByStudent.get(p.studentId) ?? [];
    list.push(p);
    pwnByStudent.set(p.studentId, list);
  }
  const bundleByStudent = new Map(bundles.map((b) => [b.studentId, b]));

  for (const student of roster) {
    const guardianId = lookup.primaryGuardianIdByStudent.get(student.id) ?? null;

    // Historical initial-services consent for every IDEA student.
    const bundle = bundleByStudent.get(student.id);
    if (bundle) {
      const initialServicesPwn = pwnByStudent
        .get(student.id)
        ?.find((p) => p.triggerEvent === "propose_initiate" && p.triggerScope === "fape_provision");
      out.push({
        id: id(),
        studentId: student.id,
        consentingPartyGuardianId: guardianId,
        consentingPartyKind: student.scenario === "aged_in_adult_student" ? "self_student" : "parent",
        consentType: "initial_services",
        status: "received",
        requestedAt: subDays(bundle.effectiveAt, 14),
        effectiveAt: bundle.effectiveAt,
        revokedAt: null,
        precedingPwnId: initialServicesPwn?.id ?? null,
        legalBasis: "IDEA Part B — initial services",
      });
    }

    switch (student.scenario) {
      case "fiie_clock_red":
      case "fiie_clock_amber":
      case "fiie_clock_warning":
      case "fiie_clock_info":
      case "kindergarten_initial":
        out.push({
          id: id(),
          studentId: student.id,
          consentingPartyGuardianId: guardianId,
          consentingPartyKind: "parent",
          consentType: "initial_evaluation",
          status: "received",
          requestedAt: subDays(TODAY, fiieReceivedDaysAgo(student.scenario) + 10),
          effectiveAt: subDays(TODAY, fiieReceivedDaysAgo(student.scenario)),
          revokedAt: null,
          precedingPwnId: null,
          legalBasis: "IDEA Part B — initial evaluation (34 CFR §300.300(a))",
        });
        break;
      case "consent_no_response":
        out.push({
          id: id(),
          studentId: student.id,
          consentingPartyGuardianId: guardianId,
          consentingPartyKind: "parent",
          consentType: "reevaluation",
          status: "requested",
          requestedAt: daysAgo(35),
          effectiveAt: null,
          revokedAt: null,
          precedingPwnId: null,
          legalBasis: "IDEA Part B — reevaluation (34 CFR §300.303)",
        });
        break;
      case "consent_refused_cessation":
        out.push({
          id: id(),
          studentId: student.id,
          consentingPartyGuardianId: guardianId,
          consentingPartyKind: "parent",
          consentType: "initial_services",
          status: "refused",
          requestedAt: daysAgo(35),
          effectiveAt: null,
          revokedAt: null,
          precedingPwnId: null,
          legalBasis: "IDEA Part B — initial services consent refused per 34 CFR §300.300(b)(3)",
        });
        break;
      case "triennial_due_soon":
        out.push({
          id: id(),
          studentId: student.id,
          consentingPartyGuardianId: guardianId,
          consentingPartyKind: "parent",
          consentType: "reevaluation",
          status: "requested",
          requestedAt: daysAgo(5),
          effectiveAt: null,
          revokedAt: null,
          precedingPwnId: null,
          legalBasis: "IDEA Part B — triennial reevaluation",
        });
        break;
    }
  }
  return out;
}

function fiieReceivedDaysAgo(scenario: ScenarioTag): number {
  // Approx calendar days that translate to the school-day target.
  switch (scenario) {
    case "fiie_clock_red":
      return 66;
    case "fiie_clock_amber":
      return 62;
    case "fiie_clock_warning":
      return 53;
    case "fiie_clock_info":
      return 45;
    case "kindergarten_initial":
      return 90;
    default:
      return 30;
  }
}

function subDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() - n);
  return out;
}

/**
 * Build ARD meetings. Most IDEA students have an annual ARD held within the
 * year. Scenarios diverge:
 *  • annual_ard_overdue_long → no meeting in last year (rendered as null)
 *  • annual_ard_overdue_recent → scheduled but not held
 *  • failed_ard_scheduling → scheduled 3x, none held
 *  • removal_threshold_breach → MDR overdue (no held meeting)
 */
export function buildMeetings(
  roster: StudentSeed[],
  bundles: IepBundle[],
): MeetingSeed[] {
  const out: MeetingSeed[] = [];
  const bundleByStudent = new Map(bundles.map((b) => [b.studentId, b]));
  for (const student of roster) {
    const bundle = bundleByStudent.get(student.id);
    if (!bundle) continue;

    switch (student.scenario) {
      case "annual_ard_overdue_long":
        // No annual ARD in the past 16 months. We don't emit a meeting row;
        // the overdue state is computed from iep.annualReviewDueAt < today.
        break;
      case "consent_no_response":
        // Aisha Patel — parent hasn't responded to consent. CM schedules an
        // ARD anyway to discuss next steps. Demonstrates Cluster 2 acceptance:
        // §300.321 roster has LEA rep + SPED teacher + parent, deliberately
        // NO gen-ed teacher. The prep page surfaces the role gap; the doc's
        // "Find gen-ed teacher" picker pulls candidates from Aisha's section
        // enrollments.
        out.push({
          id: stableId("meetings", `${student.legalName}:annual_review:gen_ed_gap`),
          studentId: student.id,
          meetingType: "annual_review",
          subtype: "annual",
          scheduledAt: daysFromNow(14),
          heldAt: null,
          organizerStaffKey: bundle.caseManagerStaffKey,
          participants: [
            { staffKey: "cm_brooks", role: "case_manager" },
            { staffKey: "principal_northbrook_patel", role: "administrator" },
            { staffKey: "sped_robinson", role: "special_ed_teacher" },
            { guardianForStudentId: student.id, role: "parent" },
          ],
        });
        break;
      case "annual_ard_overdue_recent":
        out.push({
          id: stableId("meetings", `${student.legalName}:annual_review:scheduled`),
          studentId: student.id,
          meetingType: "annual_review",
          subtype: "annual",
          scheduledAt: daysFromNow(7),
          heldAt: null,
          organizerStaffKey: bundle.caseManagerStaffKey,
        });
        break;
      case "failed_ard_scheduling":
        // Three attempted ARD meetings — none held.
        for (let i = 0; i < 3; i++) {
          out.push({
            id: stableId("meetings", `${student.legalName}:annual_review:attempt${i}`),
            studentId: student.id,
            meetingType: "annual_review",
            subtype: "annual",
            scheduledAt: daysAgo(45 - i * 14),
            heldAt: null,
            organizerStaffKey: bundle.caseManagerStaffKey,
          });
        }
        break;
      case "removal_threshold_breach":
        // MDR overdue — placement-change decision happened 12 school days ago.
        out.push({
          id: stableId("meetings", `${student.legalName}:manifestation_determination`),
          studentId: student.id,
          meetingType: "amendment",
          subtype: "manifestation_determination",
          scheduledAt: null,
          heldAt: null,
          organizerStaffKey: bundle.caseManagerStaffKey,
        });
        break;
      case "graduating_senior":
        out.push({
          id: stableId("meetings", `${student.legalName}:transition`),
          studentId: student.id,
          meetingType: "transition",
          subtype: "transition",
          scheduledAt: daysFromNow(21),
          heldAt: null,
          organizerStaffKey: bundle.caseManagerStaffKey,
        });
        out.push({
          id: stableId("meetings", `${student.legalName}:annual_review:held`),
          studentId: student.id,
          meetingType: "annual_review",
          subtype: "annual",
          scheduledAt: monthsAgo(2),
          heldAt: monthsAgo(2),
          organizerStaffKey: bundle.caseManagerStaffKey,
        });
        break;
      default:
        // Healthy default: one annual ARD held within the past 4 months.
        out.push({
          id: stableId("meetings", `${student.legalName}:annual_review:held`),
          studentId: student.id,
          meetingType: "annual_review",
          subtype: "annual",
          scheduledAt: monthsAgo(4),
          heldAt: monthsAgo(4),
          organizerStaffKey: bundle.caseManagerStaffKey,
        });
    }
  }
  return out;
}

/**
 * Build REED records — one per evaluation that's in flight + a few for
 * triennial reevaluations to populate the evaluation drawer checklist.
 */
export function buildReeds(evaluations: EvaluationSeed[]): ReedSeed[] {
  return evaluations
    .filter((e) => e.state === "in_progress" || e.evaluationType === "reevaluation")
    .map((e) => ({
      id: id(),
      studentId: e.studentId,
      evaluationId: e.id,
      conductedAt: e.consentReceivedAt ?? daysAgo(20),
      attendees: [],
      additionalAssessmentsNeeded: e.assessments.length > 0,
      rationale: e.assessments.length > 0
        ? "ARD committee reviewed existing data and determined additional cognitive + academic assessments are needed."
        : null,
      parentInformedOfRightToRequestAt: e.consentReceivedAt ?? daysAgo(20),
    }));
}

export type { FamilyGuardianLookup };
