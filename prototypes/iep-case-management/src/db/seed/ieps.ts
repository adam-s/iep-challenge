/**
 * Build IEPs / IEP versions / goals / supports / services for the roster.
 *
 * Most students with `eligibility = idea` get a current IEP. The named
 * scenarios bend the shape:
 *   • `annual_ard_overdue_long` → effective date 16 months ago, annualReview overdue
 *   • `annual_ard_overdue_recent` → effective date 12.5 months ago
 *   • `triennial_due_soon` → IEP fine, but reevaluation timeline lands near
 *   • `high_support_count` → 10 supports across 5 teachers (Liam Carter)
 *   • `consent_refused_cessation` → no IEP (parent refused initial services)
 *   • `aged_in_adult_student` → keeps IEP through end of year
 *   • `iaes_drug_offense` → IEP exists but the placement is alternative
 */

import type {
  EligibilityType,
  StudentSeed,
} from "./types";
import { daysAgo, id, monthsAgo, stableId, TODAY } from "./types";
import { staffByKey } from "./district";
import {
  GOAL_TEMPLATES,
  SERVICE_TEMPLATES,
  SUPPORT_TEMPLATES,
  type GoalTemplate,
  type ServiceTemplate,
  type SupportTemplate,
} from "./templates";

export interface IepBundle {
  iepId: string;
  iepVersionId: string;
  studentId: string;
  studentLegalName: string;
  studentPreferredName: string;
  schoolKey: StudentSeed["homeSchool"];
  caseManagerStaffKey: string;
  effectiveAt: Date;
  annualReviewDueAt: Date;
  approvalState: "effective" | "draft" | "in_review";
  goals: Array<{
    id: string;
    template: GoalTemplate;
    /** Goal-level owner — typically the SPED teacher or case manager. */
    ownerStaffKey: string;
  }>;
  supports: Array<{
    id: string;
    template: SupportTemplate;
    /** The teacher/RSP responsible for delivering the support. */
    responsibleStaffKey: string;
  }>;
  services: Array<{
    id: string;
    template: ServiceTemplate;
    providerStaffKey: string;
  }>;
}

/**
 * Returns true if the scenario should get a full IEP. Child-find,
 * 504-only, and consent-refused-cessation cases get no IEP rows.
 */
function shouldHaveIep(student: StudentSeed): boolean {
  if (student.eligibility !== "idea" && student.eligibility !== "section_504_dual_with_idea") {
    return false;
  }
  if (student.scenario === "consent_refused_cessation") {
    // Initial services consent refused → no active IEP. (Cessation PWN is
    // built in timeline.ts.)
    return false;
  }
  return true;
}

/** Goals matched to the student's primary disability + grade band. */
function goalsForStudent(student: StudentSeed): GoalTemplate[] {
  const pool: GoalTemplate[] = [];
  const isElementary = ["K", "1", "2", "3", "4", "5"].includes(student.gradeLevel);
  const isHigh = ["9", "10", "11", "12"].includes(student.gradeLevel);

  switch (student.primaryDisability) {
    case "specific_learning_disability":
      pool.push(GOAL_TEMPLATES[0]); // reading fluency
      pool.push(GOAL_TEMPLATES[isElementary ? 3 : 4]); // math comp vs reasoning
      pool.push(GOAL_TEMPLATES[2]); // written expression
      break;
    case "speech_or_language_impairment":
      pool.push(GOAL_TEMPLATES[5]); // articulation
      pool.push(GOAL_TEMPLATES[6]); // social communication
      break;
    case "other_health_impairment":
      pool.push(GOAL_TEMPLATES[8]); // executive function
      pool.push(GOAL_TEMPLATES[3]); // math computation
      break;
    case "autism":
      pool.push(GOAL_TEMPLATES[6]); // social communication
      pool.push(GOAL_TEMPLATES[7]); // self-regulation
      if (isHigh) pool.push(GOAL_TEMPLATES[10]); // transition vocational
      else if (isElementary) pool.push(GOAL_TEMPLATES[9]); // functional life
      else pool.push(GOAL_TEMPLATES[8]); // executive function
      break;
    case "emotional_disturbance":
      pool.push(GOAL_TEMPLATES[7]); // self-regulation
      pool.push(GOAL_TEMPLATES[1]); // reading comprehension
      pool.push(GOAL_TEMPLATES[8]); // executive function
      break;
    case "intellectual_disability":
    case "multiple_disabilities":
    case "developmental_delay":
      pool.push(GOAL_TEMPLATES[9]); // functional life
      pool.push(GOAL_TEMPLATES[0]); // reading fluency (adapted)
      pool.push(GOAL_TEMPLATES[5]); // articulation
      break;
    default:
      pool.push(GOAL_TEMPLATES[0]);
      pool.push(GOAL_TEMPLATES[8]);
  }
  return pool.slice(0, 3);
}

/** Supports — most students get 2-3, Liam Carter gets 10 (the stress case). */
function supportsForStudent(student: StudentSeed): SupportTemplate[] {
  if (student.scenario === "high_support_count") {
    // Liam — every support template (10 total).
    return SUPPORT_TEMPLATES.slice(0, 10);
  }
  const base: SupportTemplate[] = [];
  switch (student.primaryDisability) {
    case "specific_learning_disability":
      base.push(SUPPORT_TEMPLATES[0]); // extended time
      base.push(SUPPORT_TEMPLATES[3]); // chunked instructions
      base.push(SUPPORT_TEMPLATES[11]); // text-to-speech
      break;
    case "autism":
      base.push(SUPPORT_TEMPLATES[1]); // preferential seating
      base.push(SUPPORT_TEMPLATES[9]); // visual schedule
      base.push(SUPPORT_TEMPLATES[10]); // break card
      break;
    case "emotional_disturbance":
      base.push(SUPPORT_TEMPLATES[10]); // break card
      base.push(SUPPORT_TEMPLATES[4]); // frequent breaks
      base.push(SUPPORT_TEMPLATES[1]); // preferential seating
      break;
    case "other_health_impairment":
      base.push(SUPPORT_TEMPLATES[0]); // extended time
      base.push(SUPPORT_TEMPLATES[4]); // frequent breaks
      break;
    case "speech_or_language_impairment":
      base.push(SUPPORT_TEMPLATES[6]); // oral admin of directions
      break;
    case "intellectual_disability":
    case "multiple_disabilities":
    case "developmental_delay":
      base.push(SUPPORT_TEMPLATES[7]); // modified passages
      base.push(SUPPORT_TEMPLATES[8]); // alt response format
      base.push(SUPPORT_TEMPLATES[14]); // SPED consult
      break;
    default:
      base.push(SUPPORT_TEMPLATES[0]);
      base.push(SUPPORT_TEMPLATES[3]);
  }
  return base;
}

/** Services driven by primary disability. */
function servicesForStudent(student: StudentSeed): ServiceTemplate[] {
  const base: ServiceTemplate[] = [];
  switch (student.primaryDisability) {
    case "specific_learning_disability":
      base.push(SERVICE_TEMPLATES[0]); // SPED reading
      if (student.scenario === "services_under_delivered") {
        base.push(SERVICE_TEMPLATES[1]); // + math (so the deficit is visible)
      }
      break;
    case "speech_or_language_impairment":
      base.push(SERVICE_TEMPLATES[3]); // articulation
      base.push(SERVICE_TEMPLATES[4]); // pragmatic
      break;
    case "other_health_impairment":
      base.push(SERVICE_TEMPLATES[8]); // counseling
      break;
    case "autism":
      base.push(SERVICE_TEMPLATES[3]); // articulation
      base.push(SERVICE_TEMPLATES[5]); // OT
      base.push(SERVICE_TEMPLATES[9]); // BCBA
      break;
    case "emotional_disturbance":
      base.push(SERVICE_TEMPLATES[8]); // counseling
      base.push(SERVICE_TEMPLATES[9]); // BCBA
      break;
    case "intellectual_disability":
    case "multiple_disabilities":
      base.push(SERVICE_TEMPLATES[0]); // SPED reading
      base.push(SERVICE_TEMPLATES[7]); // PT
      base.push(SERVICE_TEMPLATES[5]); // OT
      break;
    default:
      base.push(SERVICE_TEMPLATES[0]);
  }
  return base;
}

function effectiveDateFor(student: StudentSeed): Date {
  switch (student.scenario) {
    case "annual_ard_overdue_long":
      // 16 months ago — about 4 months past the 365-day annual review.
      return monthsAgo(16);
    case "annual_ard_overdue_recent":
      // ~12.5 months ago — 15 days past the annual.
      return daysAgo(380);
    case "graduating_senior":
      return monthsAgo(10);
    case "iaes_drug_offense":
      return monthsAgo(8);
    case "triennial_due_soon":
      return monthsAgo(9);
    default:
      // Random-ish but stable: 2-10 months back.
      const months = 2 + (student.legalName.length % 9);
      return monthsAgo(months);
  }
}

/** Who is responsible for which support — assigned by school. */
function supportResponsibilityStaffKey(
  student: StudentSeed,
  template: SupportTemplate,
): string {
  // Liam Carter's high_support_count case spreads supports across 5 teachers
  // intentionally — gen-ed at Northbrook, SPED Robinson, SLP, OT, BCBA.
  if (student.scenario === "high_support_count") {
    if (template.supportType === "support_for_school_personnel") return "sped_robinson";
    if (template.supportType === "assistive_technology") {
      // AAC device → BCBA; word-prediction → SPED; TTS → gen-ed Khan
      if (template.description.includes("AAC")) return "rsp_bcba_freeman";
      if (template.description.includes("Word-prediction")) return "sped_robinson";
      return "ged_khan";
    }
    // Rotate accommodations across Khan / Simmons / SPED for the demo.
    if (template.description.includes("Extended time")) return "ged_khan";
    if (template.description.includes("Reduced visual clutter")) return "ged_simmons";
    if (template.description.includes("Chunked")) return "ged_khan";
    if (template.description.includes("Frequent breaks")) return "sped_robinson";
    if (template.description.includes("noise-reducing")) return "rsp_ot_cho";
    if (template.description.includes("Oral administration")) return "sped_robinson";
    return "ged_khan";
  }

  if (template.supportType === "support_for_school_personnel") {
    // SPED teacher coverage by school.
    return spedTeacherKeyForSchool(student.homeSchool);
  }
  if (template.supportType === "assistive_technology") {
    return spedTeacherKeyForSchool(student.homeSchool);
  }
  return genEdTeacherKeyForSchool(student.homeSchool);
}

function spedTeacherKeyForSchool(school: StudentSeed["homeSchool"]): string {
  switch (school) {
    case "maple_grove_es":
      return "sped_chen";
    case "pinecrest_es":
      return "sped_diaz";
    case "northbrook_ms":
    case "westfield_ms":
      return "sped_robinson";
    case "cedar_falls_hs":
    case "bridgewater_alt_hs":
      return "sped_lewis";
  }
}

function genEdTeacherKeyForSchool(school: StudentSeed["homeSchool"]): string {
  switch (school) {
    case "maple_grove_es":
      return "ged_perez";
    case "pinecrest_es":
      return "ged_sutton";
    case "northbrook_ms":
      return "ged_khan";
    case "westfield_ms":
      return "ged_garcia";
    case "cedar_falls_hs":
    case "bridgewater_alt_hs":
      return "ged_okafor_jr";
  }
}

function providerForService(template: ServiceTemplate): string {
  switch (template.serviceType) {
    case "speech_language":
      return "rsp_slp_chen_lin";
    case "occupational_therapy":
      return "rsp_ot_cho";
    case "physical_therapy":
      return "rsp_pt_okonkwo";
    case "counseling":
      return "rsp_counselor_powell";
    case "behavioral_support":
      return "rsp_bcba_freeman";
    case "special_education":
      // SPED service provider == SPED teacher at the building.
      return "sped_robinson"; // good default; school-specific override done in caller
    default:
      return "rsp_slp_chen_lin";
  }
}

/** Build all IEP bundles from a roster. */
export function buildIepBundles(roster: StudentSeed[]): IepBundle[] {
  const bundles: IepBundle[] = [];
  for (const student of roster) {
    if (!shouldHaveIep(student)) continue;
    const iepId = stableId("ieps", student.legalName);
    const iepVersionId = stableId("iep_versions", `${student.legalName}:v1`);
    const effective = effectiveDateFor(student);
    const annualReviewDue = new Date(effective);
    annualReviewDue.setFullYear(annualReviewDue.getFullYear() + 1);

    const goalTemplates = goalsForStudent(student);
    const goals = goalTemplates.map((t) => ({
      id: id(),
      template: t,
      ownerStaffKey: spedTeacherKeyForSchool(student.homeSchool),
    }));

    const supportTemplates = supportsForStudent(student);
    const supports = supportTemplates.map((t) => ({
      id: id(),
      template: t,
      responsibleStaffKey: supportResponsibilityStaffKey(student, t),
    }));

    const serviceTemplates = servicesForStudent(student);
    const services = serviceTemplates.map((t) => {
      let providerKey = providerForService(t);
      if (t.serviceType === "special_education") {
        providerKey = spedTeacherKeyForSchool(student.homeSchool);
      }
      // The "implementer_no_acknowledge" scenario is about Mr. Khan never
      // ack'ing notices for ELA. We anchor it on a gen-ed teacher routed via
      // the support responsibility rows (not service plans); nothing to override here.
      return {
        id: id(),
        template: t,
        providerStaffKey: providerKey,
      };
    });

    bundles.push({
      iepId,
      iepVersionId,
      studentId: student.id,
      studentLegalName: student.legalName,
      studentPreferredName: student.preferredName,
      schoolKey: student.homeSchool,
      caseManagerStaffKey:
        student.caseManagerKey ?? caseManagerKeyForSchool(student.homeSchool),
      effectiveAt: effective,
      annualReviewDueAt: annualReviewDue,
      approvalState: "effective",
      goals,
      supports,
      services,
    });
  }
  return bundles;
}

function caseManagerKeyForSchool(school: StudentSeed["homeSchool"]): string {
  switch (school) {
    case "maple_grove_es":
      return "cm_alvarez";
    case "pinecrest_es":
      return "cm_holloway";
    case "northbrook_ms":
      return "cm_brooks";
    case "westfield_ms":
      return "cm_nguyen";
    case "cedar_falls_hs":
      return "cm_carter";
    case "bridgewater_alt_hs":
      return "cm_morales";
  }
}

// Re-export for downstream modules.
export { TODAY };
export type { EligibilityType };

/** Sanity helper: count IDs for the snapshot. */
export function countIepRows(bundles: IepBundle[]) {
  const goals = bundles.reduce((acc, b) => acc + b.goals.length, 0);
  const supports = bundles.reduce((acc, b) => acc + b.supports.length, 0);
  const services = bundles.reduce((acc, b) => acc + b.services.length, 0);
  return {
    ieps: bundles.length,
    iepVersions: bundles.length,
    goals,
    supports,
    services,
  };
}

/** Confirm that the staff key referenced by every bundle exists. */
export function validateStaffKeys(bundles: IepBundle[]) {
  const seenKeys = new Set<string>();
  for (const b of bundles) {
    seenKeys.add(b.caseManagerStaffKey);
    for (const g of b.goals) seenKeys.add(g.ownerStaffKey);
    for (const s of b.supports) seenKeys.add(s.responsibleStaffKey);
    for (const sv of b.services) seenKeys.add(sv.providerStaffKey);
  }
  for (const key of seenKeys) {
    staffByKey(key); // throws if unknown
  }
}
