import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ieps, iepVersions, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { AmendmentWizard } from "./AmendmentWizard";

type SearchParams = Promise<{
  student?: string;
  iepVersionId?: string;
}>;

export default async function AmendmentWizardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");
  if (persona.kind !== "case_manager" && persona.kind !== "administrator") {
    redirect("/");
  }

  const sp = await searchParams;
  if (!sp.student) {
    return (
      <UnavailableShell
        title="Pick a student first"
        body="Open this wizard from a student's record so we know which IEP version you're amending."
      />
    );
  }

  const tenantId = await getActiveTenantId();
  const db = getDb();

  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
      primaryLanguage: students.primaryLanguage,
    })
    .from(students)
    .where(and(eq(students.tenantId, tenantId), eq(students.id, sp.student)))
    .limit(1);
  if (!student) {
    return (
      <UnavailableShell
        title="Student not found"
        body="That student id doesn't match anyone in your tenant. The link may be stale — open the wizard from /students."
      />
    );
  }

  // Resolve the IEP version: explicit ?iepVersionId wins, otherwise the
  // most-recent effective version on file.
  let versionId: string | null = sp.iepVersionId ?? null;
  let versionLabel: string | null = null;
  if (versionId) {
    const [v] = await db
      .select({
        id: iepVersions.id,
        versionNumber: iepVersions.versionNumber,
        approvalState: iepVersions.approvalState,
      })
      .from(iepVersions)
      .where(
        and(eq(iepVersions.tenantId, tenantId), eq(iepVersions.id, versionId)),
      )
      .limit(1);
    if (!v) versionId = null;
    else
      versionLabel = `v${v.versionNumber} · ${v.approvalState}`;
  }
  if (!versionId) {
    const [active] = await db
      .select({
        id: iepVersions.id,
        versionNumber: iepVersions.versionNumber,
      })
      .from(iepVersions)
      .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
      .where(
        and(
          eq(iepVersions.tenantId, tenantId),
          eq(ieps.studentId, student.id),
          eq(iepVersions.approvalState, "effective"),
        ),
      )
      .orderBy(desc(iepVersions.effectiveAt))
      .limit(1);
    if (!active) {
      return (
        <UnavailableShell
          title="No effective IEP to amend"
          body={`${student.preferredName ?? student.legalName} doesn't have an effective IEP version on file. Finalize an IEP before recording an amendment.`}
        />
      );
    }
    versionId = active.id;
    versionLabel = `v${active.versionNumber} · effective`;
  }

  return (
    <AmendmentWizard
      studentId={student.id}
      studentName={student.preferredName ?? student.legalName}
      iepVersionId={versionId}
      iepVersionLabel={versionLabel ?? "current effective version"}
    />
  );
}

function UnavailableShell({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto w-full max-w-[48rem] space-y-3 px-6 py-10">
      <h1 className="text-hero font-heading text-fg-default">{title}</h1>
      <p className="text-body text-fg-muted">{body}</p>
    </div>
  );
}
