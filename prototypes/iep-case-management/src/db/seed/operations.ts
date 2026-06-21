/**
 * Service sessions, goal measurements, support deliveries (evidence_items),
 * and implementation notices.
 *
 * Most students get a healthy slice of each. Named scenarios shape the data
 * so the drift is visible:
 *  • services_under_delivered → only 4 of 12 planned sessions delivered
 *  • stale_goal_data → 4 goals with no measurements in > 30 days
 *  • implementer_no_acknowledge → Mr. Khan's notices all `delivered` not
 *    `acknowledged`
 */

import type { StudentSeed } from "./types";
import { daysAgo, id } from "./types";
import type { IepBundle } from "./ieps";

export interface ServiceSessionSeed {
  id: string;
  serviceId: string;
  studentId: string;
  providerStaffKey: string;
  minutesDelivered: number | null;
  scheduledAt: Date;
  deliveredAt: Date | null;
  status: "scheduled" | "delivered" | "missed" | "modified" | "cancelled";
  missReason: string | null;
  notes: string | null;
}

export interface GoalMeasurementSeed {
  id: string;
  goalId: string;
  capturedAt: Date;
  value: string;
  rubric: "independent" | "with_prompt" | "with_support" | "not_yet";
  capturedByStaffKey: string;
  notes: string;
}

export interface SupportDeliverySeed {
  id: string;
  studentId: string;
  iepVersionId: string;
  supportId: string;
  capturedByStaffKey: string;
  capturedAt: Date;
  state: "delivered" | "modified" | "not_applicable" | "blocked" | "not_yet";
  summary: string;
}

export interface ImplementationNoticeSeed {
  id: string;
  iepVersionId: string;
  recipientStaffKey: string;
  responsibilityRef: string;
  status: "pending" | "delivered" | "acknowledged" | "failed";
  deliveredAt: Date | null;
  acknowledgedAt: Date | null;
  failureReason: string | null;
}

/**
 * Implementation notices — one per (support owner + service provider + case
 * manager) per IEP version. Scenario adjustments:
 *  • implementer_no_acknowledge → Mr. Khan's notices stay `delivered`, never
 *    acknowledged.
 *  • Default → 85% acknowledged, 15% delivered-not-ack (random sprinkle).
 */
export function buildImplementationNotices(
  roster: StudentSeed[],
  bundles: IepBundle[],
): ImplementationNoticeSeed[] {
  const out: ImplementationNoticeSeed[] = [];
  const studentByBundleId = new Map(bundles.map((b) => [b.iepVersionId, b]));
  const studentScenario = new Map(roster.map((s) => [s.id, s.scenario]));

  for (const b of bundles) {
    const recipients = new Set<string>();
    recipients.add(b.caseManagerStaffKey);
    for (const s of b.supports) recipients.add(s.responsibleStaffKey);
    for (const s of b.services) recipients.add(s.providerStaffKey);

    let i = 0;
    for (const recipient of recipients) {
      i++;
      const scenario = studentScenario.get(b.studentId);
      // Mr. Khan never acknowledges — but only for the implementer scenario,
      // and only for Zoey's IEP (so other students' Khan-routed supports stay
      // healthy enough that the failure pattern is one student deep).
      const isKhanUnack =
        scenario === "implementer_no_acknowledge" && recipient === "ged_khan";
      const stale = isKhanUnack ? false : (b.iepVersionId.charCodeAt(0) + i) % 7 === 0;
      const stat: ImplementationNoticeSeed["status"] = isKhanUnack
        ? "delivered"
        : stale
          ? "delivered"
          : "acknowledged";

      const deliveredDate = daysAgo(daysSince(b.effectiveAt) - 1);
      out.push({
        id: id(),
        iepVersionId: b.iepVersionId,
        recipientStaffKey: recipient,
        responsibilityRef:
          recipient === b.caseManagerStaffKey
            ? `case_management:${b.iepVersionId}`
            : `iep_version:${b.iepVersionId}`,
        status: stat,
        deliveredAt: deliveredDate,
        acknowledgedAt:
          stat === "acknowledged" ? daysAgo(daysSince(b.effectiveAt) - 4) : null,
        failureReason: null,
      });
    }
  }
  return out;
}

function daysSince(d: Date): number {
  return Math.max(1, Math.floor((Date.now() - d.getTime()) / 86400000));
}

/**
 * Service sessions — last 6 weeks. Most students hit ~85% delivered. The
 * `services_under_delivered` student lands at ~33%. The case-manager named
 * scenarios get clean histories so the demo signal stays clean.
 */
export function buildServiceSessions(
  roster: StudentSeed[],
  bundles: IepBundle[],
): ServiceSessionSeed[] {
  const out: ServiceSessionSeed[] = [];
  const studentScenario = new Map(roster.map((s) => [s.id, s.scenario]));

  for (const b of bundles) {
    const scenario = studentScenario.get(b.studentId);
    const deliveryRate = scenario === "services_under_delivered" ? 0.33 : 0.85;

    for (const svc of b.services) {
      const weeklyOccurrences = svc.template.frequency.startsWith("5") ? 5 : svc.template.frequency.startsWith("2") ? 2 : 1;
      const totalSessions = weeklyOccurrences * 6; // 6 weeks of history
      for (let i = 0; i < totalSessions; i++) {
        const scheduled = daysAgo(i * Math.floor(7 / weeklyOccurrences) + (i % 2));
        const delivered = Math.random() < deliveryRate;
        const missed = !delivered && Math.random() < 0.6;
        const status: ServiceSessionSeed["status"] = delivered
          ? "delivered"
          : missed
            ? "missed"
            : "modified";
        // Ms. Chen missed 5 in a row at Roosevelt — bake into Liam Carter's
        // earliest sessions (he's at Northbrook so Chen routes there).
        const liamRouted =
          scenario === "high_support_count" &&
          svc.template.serviceType === "speech_language";
        const forcedMiss = liamRouted && i < 5;
        const finalStatus = forcedMiss ? "missed" : status;

        out.push({
          id: id(),
          serviceId: svc.id,
          studentId: b.studentId,
          providerStaffKey: svc.providerStaffKey,
          minutesDelivered: finalStatus === "delivered" ? svc.template.minutes : finalStatus === "modified" ? Math.round(svc.template.minutes * 0.6) : 0,
          scheduledAt: scheduled,
          deliveredAt: finalStatus === "delivered" || finalStatus === "modified" ? scheduled : null,
          status: finalStatus,
          missReason: finalStatus === "missed" ? (forcedMiss ? "provider_campus_conflict" : "student_absent") : null,
          notes: finalStatus === "modified" ? "Modified — student arrived late; abbreviated session." : null,
        });
      }
    }
  }
  return out;
}

/**
 * Goal measurements — weekly probes per goal for healthy students. The
 * `stale_goal_data` scenario student has measurements that stop at day 35,
 * so /today shows them as overdue on the SPED-teacher home.
 */
export function buildGoalMeasurements(
  roster: StudentSeed[],
  bundles: IepBundle[],
): GoalMeasurementSeed[] {
  const out: GoalMeasurementSeed[] = [];
  const studentScenario = new Map(roster.map((s) => [s.id, s.scenario]));
  const rubrics: GoalMeasurementSeed["rubric"][] = [
    "with_support",
    "with_prompt",
    "with_prompt",
    "independent",
    "independent",
  ];

  for (const b of bundles) {
    const scenario = studentScenario.get(b.studentId);
    const isStale = scenario === "stale_goal_data";
    for (const goal of b.goals) {
      const probeCount = isStale ? 3 : 8;
      const startOffset = isStale ? 35 : 0;
      for (let i = 0; i < probeCount; i++) {
        out.push({
          id: id(),
          goalId: goal.id,
          capturedAt: daysAgo(startOffset + i * 5),
          value: probeValueFor(goal.template.domain, i, isStale),
          rubric: rubrics[i % rubrics.length],
          capturedByStaffKey: goal.ownerStaffKey,
          notes: notesFor(goal.template.domain, i),
        });
      }
    }
  }
  return out;
}

function probeValueFor(domain: string, i: number, stale: boolean): string {
  // Stale students stagnate; healthy students trend upward.
  const baseByDomain: Record<string, number> = {
    reading: 85,
    written_expression: 62,
    mathematics: 65,
    speech_language: 60,
    social_communication: 50,
    behavior: 40,
    executive_function: 55,
    functional_life_skills: 60,
    transition: 70,
  };
  const base = baseByDomain[domain] ?? 60;
  if (stale) return String(base + (i % 3));
  return String(base + i * 3 + Math.floor(Math.random() * 4));
}

function notesFor(domain: string, i: number): string {
  if (domain === "reading") return `Cold-read probe; ${i % 2 === 0 ? "self-corrected one decoding error" : "fluent on familiar pattern"}.`;
  if (domain === "speech_language") return "/r/-initial single words. Pull-out setting.";
  if (domain === "behavior") return "ABC log: no peer-directed incidents during the probe window.";
  return "";
}

/**
 * Support deliveries — last 2 weeks of evidence_items per student×support.
 * The `implementer_no_acknowledge` scenario gets sparse data (teacher hasn't
 * been logging); other students get healthy "delivered" streaks.
 */
export function buildSupportDeliveries(
  roster: StudentSeed[],
  bundles: IepBundle[],
): SupportDeliverySeed[] {
  const out: SupportDeliverySeed[] = [];
  const studentScenario = new Map(roster.map((s) => [s.id, s.scenario]));

  for (const b of bundles) {
    const scenario = studentScenario.get(b.studentId);
    for (const support of b.supports) {
      const isKhanRouted = support.responsibleStaffKey === "ged_khan";
      // Zoey's Khan-routed supports never get logged (0% delivered streak).
      const sparseLog =
        (scenario === "implementer_no_acknowledge" && isKhanRouted);
      const days = sparseLog ? 0 : 10;
      for (let i = 0; i < days; i++) {
        out.push({
          id: id(),
          studentId: b.studentId,
          iepVersionId: b.iepVersionId,
          supportId: support.id,
          capturedByStaffKey: support.responsibleStaffKey,
          capturedAt: daysAgo(i + 1),
          state: "delivered",
          summary: `Support delivered as written.`,
        });
      }
    }
  }
  return out;
}
