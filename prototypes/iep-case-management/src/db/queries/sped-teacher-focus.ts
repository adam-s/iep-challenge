import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goalMeasurements,
  goals,
  implementationNotices,
  iepVersions,
  ieps,
  supportObligations,
} from "@/db/schema";

export type TeacherFocusKind =
  | "goalEvidence"
  | "supportDelivery"
  | "newAssignment";

export type TeacherFocusStatus = "ok" | "warning" | "overdue" | "info";

export interface TeacherFocusFact {
  label: string;
  value: string;
  status?: TeacherFocusStatus;
}

export interface TeacherFocusSummary {
  kind: TeacherFocusKind;
  headline: string;
  detail: string;
  status: TeacherFocusStatus;
  facts: TeacherFocusFact[];
  action: {
    label: string;
    href: string;
  };
  /** Present only when kind === "goalEvidence"; carries the trend-strip
   *  inputs + the goal id the inline capture form needs. The home page
   *  intentionally drops these so triage stays scannable. */
  goalCapture?: {
    goalId: string;
    target: string | null;
    lastCapturedAt: string | null;
    lastValue: string | null;
    daysSinceLastCapture: number | null;
  };
}

export interface TeacherFocusInput {
  kind: TeacherFocusKind;
  goalId?: string;
  supportId?: string;
  iepVersionId?: string;
  lessonId?: string;
}

export async function getStudentSpedTeacherFocus(
  tenantId: string,
  studentId: string,
  input: TeacherFocusInput,
  now: Date,
): Promise<TeacherFocusSummary | null> {
  switch (input.kind) {
    case "goalEvidence":
      return input.goalId
        ? getGoalEvidenceFocus(tenantId, studentId, input.goalId, now)
        : null;
    case "supportDelivery":
      return input.supportId
        ? getSupportDeliveryFocus(tenantId, studentId, input.supportId, input.lessonId)
        : null;
    case "newAssignment":
      return input.iepVersionId
        ? getNewAssignmentFocus(tenantId, studentId, input.iepVersionId)
        : null;
  }
}

async function getGoalEvidenceFocus(
  tenantId: string,
  studentId: string,
  goalId: string,
  now: Date,
): Promise<TeacherFocusSummary | null> {
  const db = getDb();
  const [goal] = await db
    .select({
      id: goals.id,
      domain: goals.domain,
      statement: goals.statement,
      target: goals.target,
      measurementMethod: goals.measurementMethod,
      reportingCadence: goals.reportingCadence,
    })
    .from(goals)
    .where(and(eq(goals.tenantId, tenantId), eq(goals.id, goalId)))
    .limit(1);
  if (!goal) return null;

  const [latest] = await db
    .select({
      capturedAt: goalMeasurements.capturedAt,
      value: goalMeasurements.value,
    })
    .from(goalMeasurements)
    .where(
      and(
        eq(goalMeasurements.tenantId, tenantId),
        eq(goalMeasurements.goalId, goalId),
      ),
    )
    .orderBy(desc(goalMeasurements.capturedAt))
    .limit(1);

  const daysSince = latest
    ? Math.floor((now.getTime() - latest.capturedAt.getTime()) / 86_400_000)
    : null;
  const status: TeacherFocusStatus =
    daysSince == null || daysSince > 21
      ? "overdue"
      : daysSince > 7
        ? "warning"
        : "ok";

  return {
    kind: "goalEvidence",
    headline: "Capture progress evidence",
    detail:
      daysSince == null
        ? "No progress evidence on record yet — capture one probe to start the trend."
        : daysSince > 21
          ? "No recent progress evidence — capture a probe to keep the trend honest."
          : "Capture a fresh probe so the trend stays current.",
    status,
    facts: [
      { label: "Domain", value: prettyDomain(goal.domain) },
      {
        label: "Last captured",
        value: latest
          ? `${latest.capturedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}${daysSince != null ? ` · ${daysSince}d ago` : ""}`
          : "Never",
        status,
      },
      { label: "Target", value: goal.target ?? "—" },
      { label: "Method", value: goal.measurementMethod ?? "—" },
    ],
    action: { label: "Open goal", href: `/students/${studentId}#goal-${goalId}` },
    goalCapture: {
      goalId,
      target: goal.target,
      lastCapturedAt: latest ? latest.capturedAt.toISOString() : null,
      lastValue: latest?.value ?? null,
      daysSinceLastCapture: daysSince,
    },
  };
}

async function getSupportDeliveryFocus(
  tenantId: string,
  studentId: string,
  supportId: string,
  lessonId: string | undefined,
): Promise<TeacherFocusSummary | null> {
  const db = getDb();
  const [support] = await db
    .select({
      id: supportObligations.id,
      description: supportObligations.description,
      supportType: supportObligations.supportType,
      settingScope: supportObligations.settingScope,
      frequency: supportObligations.frequency,
    })
    .from(supportObligations)
    .where(
      and(
        eq(supportObligations.tenantId, tenantId),
        eq(supportObligations.id, supportId),
      ),
    )
    .limit(1);
  if (!support) return null;

  const facts: TeacherFocusFact[] = [
    { label: "Support", value: support.description },
    { label: "Type", value: humanize(support.supportType) },
  ];
  if (support.settingScope) {
    facts.push({ label: "Setting", value: support.settingScope });
  }
  if (support.frequency) {
    facts.push({ label: "Frequency", value: support.frequency });
  }

  return {
    kind: "supportDelivery",
    headline: "Deliver scheduled support",
    detail:
      "Mark delivered when you've provided this support in the period; the case manager sees the audit trail.",
    status: "warning",
    facts,
    action: {
      label: "Open day plan",
      href: lessonId ? `/today#lesson-${lessonId}` : "/today",
    },
  };
}

async function getNewAssignmentFocus(
  tenantId: string,
  studentId: string,
  iepVersionId: string,
): Promise<TeacherFocusSummary | null> {
  const db = getDb();
  const [version] = await db
    .select({
      id: iepVersions.id,
      effectiveAt: iepVersions.effectiveAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.id, iepVersionId),
        eq(ieps.studentId, studentId),
      ),
    )
    .limit(1);
  if (!version) return null;

  // Look up the matching implementation notice for facts (support/service counts).
  const [notice] = await db
    .select({
      roleAssignmentSlice: implementationNotices.roleAssignmentSlice,
    })
    .from(implementationNotices)
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        eq(implementationNotices.iepVersionId, iepVersionId),
      ),
    )
    .limit(1);

  const slice = notice?.roleAssignmentSlice;
  const supportCount = slice?.supports.length ?? 0;
  const serviceCount = slice?.services.length ?? 0;

  return {
    kind: "newAssignment",
    headline: "Review newly assigned supports",
    detail:
      "Take a moment to read the supports/services you've been assigned on this student's IEP.",
    status: "info",
    facts: [
      {
        label: "Effective",
        value: version.effectiveAt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      },
      {
        label: "Supports",
        value: supportCount.toString(),
        status: supportCount > 0 ? "info" : undefined,
      },
      {
        label: "Service lines",
        value: serviceCount.toString(),
        status: serviceCount > 0 ? "info" : undefined,
      },
    ],
    action: { label: "Open IEP", href: `/ieps/${iepVersionId}` },
  };
}

function humanize(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const DOMAIN_LABEL: Record<string, string> = {
  reading: "Reading",
  mathematics: "Mathematics",
  written_expression: "Written expression",
  speech_language: "Speech & language",
  occupational_therapy: "Occupational therapy",
  physical_therapy: "Physical therapy",
  social_emotional: "Social-emotional",
  behavior: "Behavior",
  functional: "Functional",
  transition: "Transition",
};

function prettyDomain(d: string): string {
  return DOMAIN_LABEL[d] ?? d.replace(/_/g, " ");
}
