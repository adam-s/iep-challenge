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
import { hasReachedAge } from "@/lib/students/age";

export default async function StudentLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();

  // Rights gate: can this persona see this student?
  const edges = await getTenantStoredEdges(tenantId);
  const scope = deriveVisibility(persona, edges);
  if (
    persona.kind !== "administrator" &&
    !scope.studentIds.has(id)
  ) {
    notFound();
  }

  const db = getDb();
  const [row] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
      schoolName: orgUnits.name,
      primaryLanguage: students.primaryLanguage,
      eligibilityType: students.eligibilityType,
      dob: students.dob,
    })
    .from(students)
    .leftJoin(orgUnits, eq(orgUnits.id, students.primarySchoolId))
    .where(and(eq(students.tenantId, tenantId), eq(students.id, id)))
    .limit(1);

  if (!row) notFound();

  // Currently effective IEP version, if any.
  const [activeVersion] = await db
    .select({
      id: iepVersions.id,
      versionNumber: iepVersions.versionNumber,
      effectiveAt: iepVersions.effectiveAt,
      annualReviewDueAt: ieps.annualReviewDueAt,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(ieps.studentId, id),
        eq(iepVersions.approvalState, "effective"),
      ),
    )
    .limit(1);

  const today = await getNow();
  const reviewDue = activeVersion?.annualReviewDueAt;
  const isOverdue = reviewDue ? reviewDue < today : false;

  const planStatus = activeVersion
    ? `Active · v${activeVersion.versionNumber} · effective ${formatMonth(activeVersion.effectiveAt)}`
    : row.eligibilityType === "child_find_in_progress"
      ? "Child Find · evaluation in progress"
      : "No active IEP";

  const alerts: NonNullable<
    React.ComponentProps<typeof StudentHeaderBar>["alerts"]
  > = [];
  if (isOverdue && reviewDue) {
    alerts.push({
      kind: "overdue",
      label: `Annual review overdue · was due ${formatMonth(reviewDue)}`,
    });
  }
  if (row.primaryLanguage === "es") {
    alerts.push({
      kind: "info",
      label: "Spanish translation required for notices",
    });
  }

  const showTransitionTab =
    hasReachedAge(row.dob, today, 14) &&
    persona.kind !== "family" &&
    persona.kind !== "gen_ed_teacher" &&
    persona.kind !== "related_service_provider";

  const showTransferTab =
    persona.kind === "case_manager" ||
    persona.kind === "administrator" ||
    persona.kind === "special_ed_teacher";

  const tabs = [
    { href: `/students/${id}`, label: "Overview" },
    ...(activeVersion
      ? [{ href: `/ieps/${activeVersion.id}`, label: "Current IEP" }]
      : []),
    { href: `/pwn/new?student=${id}`, label: "Draft PWN" },
    ...(showTransitionTab
      ? [{ href: `/students/${id}/transition`, label: "Transition" }]
      : []),
    ...(showTransferTab
      ? [{ href: `/students/${id}/transfer`, label: "Transfer" }]
      : []),
  ];

  return (
    <>
      <StudentHeaderBar
        name={row.preferredName ?? row.legalName}
        gradeLevel={row.gradeLevel}
        schoolName={row.schoolName}
        primaryLanguage={row.primaryLanguage}
        planStatus={planStatus}
        alerts={alerts}
        tabs={tabs}
      />
      {children}
    </>
  );
}

function formatMonth(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}
