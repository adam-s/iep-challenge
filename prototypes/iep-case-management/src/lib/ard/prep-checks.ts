import { countSchoolDaysBetween } from "@/lib/deadlines/calendar";
import { defaultCalendarRegistry } from "@/lib/deadlines/default-registry";
import {
  type ParticipantLike,
  type RequiredRole,
  roleLabel,
  roleStatus,
} from "./required-roles";

export interface ArdPrepInput {
  subtype: string;
  scheduledAt: Date | null;
  noticeSentAt: Date | null;
  /**
   * Participants on the meeting, enriched with the §300.321 role they fill
   * (resolved via `classifyRoleAssignment` for staff + the parent edge for
   * legal parties).
   */
  participants: ParticipantLike[];
  specialFactorsConsidered: Record<string, { considered: boolean; rationale?: string }>;
  parentLanguage: string;
  /** Parents on file for this student (resolved from rights graph). */
  parentPersonIds: string[];
  /**
   * §300.321 required-role set for this specific ARD (from
   * `requiredRolesForArd`). One check row is emitted per required role.
   */
  requiredRoles: RequiredRole[];
}

export interface ArdPrepCheck {
  key: string;
  label: string;
  passing: boolean;
  detail?: string;
}

export function runArdPrepChecks(
  args: ArdPrepInput,
  now: Date = new Date(),
): ArdPrepCheck[] {
  const checks: ArdPrepCheck[] = [];

  // §89.1050 / OBL-007 — notice must be sent ≥5 school days before meeting.
  const noticeSent = args.noticeSentAt != null;
  let noticeDetail = noticeSent ? "Sent" : "Not yet sent";
  if (noticeSent && args.scheduledAt) {
    const schoolDays = countSchoolDaysBetween(
      args.noticeSentAt!,
      args.scheduledAt,
      defaultCalendarRegistry(),
    );
    noticeDetail =
      schoolDays >= 5
        ? `Sent ${schoolDays} school days ahead`
        : `Only ${schoolDays} school days ahead — needs ≥5`;
  }
  checks.push({
    key: "notice_sent",
    label: "Notice sent to family (≥5 school days)",
    passing:
      noticeSent &&
      (!args.scheduledAt ||
        countSchoolDaysBetween(
          args.noticeSentAt!,
          args.scheduledAt,
          defaultCalendarRegistry(),
        ) >= 5),
    detail: noticeDetail,
  });

  // OBL-010 / §300.321 — one check row per required role.
  for (const role of args.requiredRoles) {
    if (role.kind === "parent") {
      // Parent presence is computed against the legal-party edge list, not
      // role_assignments. Special-case here.
      const parentInvited = args.participants.some((p) =>
        args.parentPersonIds.includes(p.personId),
      );
      const parentParticipant = parentInvited
        ? args.participants.find((p) => args.parentPersonIds.includes(p.personId))
        : undefined;
      const excused =
        parentParticipant?.excusedAt && parentParticipant?.excusedInputProvided === true;
      checks.push({
        key: "parent",
        label: roleLabel(role.kind),
        passing: parentInvited,
        detail: !parentInvited
          ? "No legal party on the invitee list"
          : excused
            ? `Excused with written input · ${parentParticipant?.displayName ?? ""}`.trim()
            : `Present · ${parentParticipant?.displayName ?? ""}`.trim(),
      });
      continue;
    }
    const status = roleStatus(role.kind, args.participants);
    const passing = status.status !== "missing";
    const detail =
      status.status === "missing"
        ? `Add a ${roleLabel(role.kind).toLowerCase()}`
        : status.status === "excused_with_input"
          ? `Excused with written input · ${status.fillerName ?? ""}`.trim()
          : `Present · ${status.fillerName ?? ""}`.trim();
    checks.push({
      key: role.kind,
      label: roleLabel(role.kind),
      passing,
      detail,
    });
  }

  // OBL-045 — special-factors checklist must be addressed at every ARD.
  const factorsConsidered = Object.values(
    args.specialFactorsConsidered ?? {},
  ).filter((v) => v?.considered).length;
  checks.push({
    key: "special_factors",
    label: "Special factors considered (5-item)",
    passing: factorsConsidered >= 1,
    detail:
      factorsConsidered === 0
        ? "Not yet considered"
        : `${factorsConsidered} factor${factorsConsidered === 1 ? "" : "s"} flagged`,
  });

  // OBL-016 — Spanish-language families need notice routed in Spanish.
  if (args.parentLanguage === "es") {
    checks.push({
      key: "spanish_routing",
      label: "Spanish-language routing acknowledged",
      passing: noticeSent,
      detail: noticeSent
        ? "Notice will deliver in Spanish + English"
        : "Send notice to activate Spanish routing",
    });
  }

  return checks;
}

export function passingCount(checks: ArdPrepCheck[]): number {
  return checks.filter((c) => c.passing).length;
}
