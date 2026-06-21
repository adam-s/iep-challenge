import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ieps, iepVersions, orgUnits, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { deriveVisibility } from "@/lib/rights/derive";
import { StudentHeaderBar } from "@/components/primitives";
import { getNow } from "@/lib/clock/now";

export default async function IepLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();

  const [version] = await db
    .select({
      id: iepVersions.id,
      versionNumber: iepVersions.versionNumber,
      effectiveAt: iepVersions.effectiveAt,
      approvalState: iepVersions.approvalState,
      supersededAt: iepVersions.supersededAt,
      iepId: ieps.id,
      studentId: ieps.studentId,
      annualReviewDueAt: ieps.annualReviewDueAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, id)))
    .limit(1);

  if (!version) notFound();

  // Rights gate.
  const edges = await getTenantStoredEdges(tenantId);
  const scope = deriveVisibility(persona, edges);
  if (
    persona.kind !== "administrator" &&
    !scope.studentIds.has(version.studentId)
  ) {
    notFound();
  }

  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
      schoolName: orgUnits.name,
      primaryLanguage: students.primaryLanguage,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(and(eq(students.tenantId, tenantId), eq(students.id, version.studentId)))
    .limit(1);
  if (!student) notFound();

  const today = await getNow();
  const reviewDue = version.annualReviewDueAt;
  const isOverdue = reviewDue ? reviewDue < today : false;

  const planStatus = `${capitalize(version.approvalState)} · v${version.versionNumber} · effective ${formatMonth(version.effectiveAt)}`;
  const alerts: NonNullable<
    React.ComponentProps<typeof StudentHeaderBar>["alerts"]
  > = [];
  if (isOverdue && reviewDue) {
    alerts.push({
      kind: "overdue",
      label: `Annual review overdue · was due ${formatMonth(reviewDue)}`,
    });
  }
  if (student.primaryLanguage === "es") {
    alerts.push({
      kind: "info",
      label: "Spanish translation required for notices",
    });
  }
  if (version.approvalState !== "effective") {
    alerts.push({
      kind: "warning",
      label: `Plan is ${version.approvalState} — not the effective version`,
    });
  }

  return (
    <>
      <StudentHeaderBar
        name={student.preferredName ?? student.legalName}
        gradeLevel={student.gradeLevel}
        schoolName={student.schoolName}
        primaryLanguage={student.primaryLanguage}
        planStatus={planStatus}
        alerts={alerts}
        tabs={[
          { href: `/students/${student.id}`, label: "Overview" },
          { href: `/ieps/${version.id}`, label: "Current IEP" },
          { href: `/ieps/${version.id}/notify`, label: "Notify" },
          { href: `/ieps/${version.id}/progress-report`, label: "Progress" },
        ]}
      />
      {children}
    </>
  );
}

function formatMonth(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
