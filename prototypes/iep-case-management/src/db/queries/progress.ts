/**
 * Quarterly progress aggregator. Reads goal_measurements + service_sessions
 * over a window and builds a deterministic plain-language draft.
 *
 * No LLM. No model. Templates are pure functions of the structured data.
 * Honors the doc thesis that compliance-relevant outputs are deterministic
 * and human-final.
 */

import { and, between, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goalMeasurements,
  goals,
  iepVersions,
  ieps,
  servicePlans,
  serviceSessions,
  students,
  supportObligations,
} from "@/db/schema";

export interface ProgressReportDraft {
  iepVersionId: string;
  studentId: string;
  studentName: string;
  windowStart: string;
  windowEnd: string;
  generatedAt: string;
  text: string;
  /** Structured data behind the prose so v3 LLM-narrative-rewriter has a hook. */
  structured: {
    goals: Array<{
      goalId: string;
      domain: string;
      statement: string;
      measurementCount: number;
      latestRubric: string | null;
      rubricBreakdown: Record<string, number>;
    }>;
    services: Array<{
      serviceId: string;
      serviceType: string;
      planned: number | null;
      delivered: number;
      missed: number;
    }>;
  };
}

export async function buildProgressReportDraft(args: {
  tenantId: string;
  iepVersionId: string;
  windowStart?: Date;
  windowEnd?: Date;
}): Promise<ProgressReportDraft> {
  const db = getDb();
  const end = args.windowEnd ?? new Date();
  const start =
    args.windowStart ??
    new Date(end.getTime() - 90 * 24 * 60 * 60 * 1000); // ~quarter

  const [versionRow] = await db
    .select({
      id: iepVersions.id,
      studentId: ieps.studentId,
      studentName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(
      and(
        eq(iepVersions.tenantId, args.tenantId),
        eq(iepVersions.id, args.iepVersionId),
      ),
    )
    .limit(1);
  if (!versionRow) {
    throw new Error(`iep_version ${args.iepVersionId} not found`);
  }
  const studentName = versionRow.preferredName ?? versionRow.studentName;
  const firstName = studentName.split(" ")[0];

  const goalRows = await db
    .select()
    .from(goals)
    .where(eq(goals.iepVersionId, args.iepVersionId));

  const supportCount = (
    await db
      .select({ id: supportObligations.id })
      .from(supportObligations)
      .where(eq(supportObligations.iepVersionId, args.iepVersionId))
  ).length;

  const goalIds = goalRows.map((g) => g.id);
  const measurementRows = goalIds.length
    ? await db
        .select()
        .from(goalMeasurements)
        .where(
          and(
            inArray(goalMeasurements.goalId, goalIds),
            between(goalMeasurements.capturedAt, start, end),
          ),
        )
    : [];

  const serviceRows = await db
    .select()
    .from(servicePlans)
    .where(eq(servicePlans.iepVersionId, args.iepVersionId));
  const serviceIds = serviceRows.map((s) => s.id);
  const sessionRows = serviceIds.length
    ? await db
        .select()
        .from(serviceSessions)
        .where(
          and(
            inArray(serviceSessions.serviceId, serviceIds),
            between(serviceSessions.scheduledAt, start, end),
          ),
        )
    : [];

  const goalsStructured = goalRows.map((g) => {
    const m = measurementRows.filter((row) => row.goalId === g.id);
    const breakdown: Record<string, number> = {};
    for (const row of m) {
      const key = row.rubric ?? row.value ?? "unspecified";
      breakdown[key] = (breakdown[key] ?? 0) + 1;
    }
    const latest = m.length
      ? m.reduce((acc, row) => (row.capturedAt > acc.capturedAt ? row : acc))
      : null;
    return {
      goalId: g.id,
      domain: g.domain,
      statement: g.statement,
      measurementCount: m.length,
      latestRubric: latest?.rubric ?? latest?.value ?? null,
      rubricBreakdown: breakdown,
    };
  });

  const servicesStructured = serviceRows.map((s) => {
    const sessions = sessionRows.filter((row) => row.serviceId === s.id);
    const delivered = sessions
      .filter((row) => row.status === "delivered")
      .reduce((acc, row) => acc + (row.minutesDelivered ?? 0), 0);
    const missed = sessions.filter((row) => row.status === "missed").length;
    return {
      serviceId: s.id,
      serviceType: s.serviceType,
      planned: s.minutes,
      delivered,
      missed,
    };
  });

  // Build the prose. Templates are conservative and never overstate progress.
  const lines: string[] = [];
  lines.push(`Progress report for ${studentName}`);
  lines.push(
    `Window: ${start.toISOString().slice(0, 10)} — ${end.toISOString().slice(0, 10)}`,
  );
  lines.push("");
  lines.push("## Goals");
  if (goalsStructured.length === 0) {
    lines.push(`No goals on file for ${firstName}'s active IEP.`);
  } else {
    for (const g of goalsStructured) {
      lines.push(`### ${g.domain.replace(/_/g, " ")} — ${g.statement}`);
      if (g.measurementCount === 0) {
        lines.push(
          `No progress data was captured for this goal in the reporting window. Re-establish a measurement cadence.`,
        );
      } else {
        const breakdown = Object.entries(g.rubricBreakdown)
          .map(([k, n]) => `${humanRubric(k)} (${n})`)
          .join(", ");
        lines.push(
          `${g.measurementCount} measurement${g.measurementCount === 1 ? "" : "s"} captured: ${breakdown}.`,
        );
        if (g.latestRubric) {
          lines.push(`Most recent: ${humanRubric(g.latestRubric)}.`);
        }
      }
      lines.push("");
    }
  }

  lines.push("## Services");
  if (servicesStructured.length === 0) {
    lines.push("No related services on the active IEP.");
  } else {
    for (const s of servicesStructured) {
      const plannedTxt = s.planned != null ? `${s.planned} planned` : "no planned minutes recorded";
      lines.push(
        `- ${s.serviceType.replace(/_/g, " ")}: ${s.delivered} minute${s.delivered === 1 ? "" : "s"} delivered (${plannedTxt})${s.missed ? `; ${s.missed} missed session${s.missed === 1 ? "" : "s"}` : ""}.`,
      );
    }
  }

  lines.push("");
  lines.push(
    `${firstName}'s IEP carries ${supportCount} support obligation${supportCount === 1 ? "" : "s"} that classroom and service-provider staff are responsible for implementing.`,
  );
  lines.push("");
  lines.push(
    "_This is a structured draft generated from session logs and goal measurements. The case manager reviews and approves before sharing._",
  );

  return {
    iepVersionId: args.iepVersionId,
    studentId: versionRow.studentId,
    studentName,
    windowStart: start.toISOString(),
    windowEnd: end.toISOString(),
    generatedAt: new Date().toISOString(),
    text: lines.join("\n"),
    structured: {
      goals: goalsStructured,
      services: servicesStructured,
    },
  };
}

function humanRubric(value: string): string {
  switch (value) {
    case "independent":
      return "Independent";
    case "with_prompt":
      return "With prompt";
    case "with_support":
      return "With support";
    case "not_yet":
      return "Not yet";
    default:
      return value.replace(/_/g, " ");
  }
}
