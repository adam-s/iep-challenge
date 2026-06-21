import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  goals,
  ieps,
  iepVersions,
  implementationNotices,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { deriveVisibility } from "@/lib/rights/derive";
import { getNow } from "@/lib/clock/now";
import { ageOnDate, hasReachedAge } from "@/lib/students/age";
import {
  TEXAS_TRANSITION_ISSUES,
  FEDERAL_POSTSECONDARY_DOMAINS,
  type TransitionConsiderationState,
} from "@/lib/transition/checklist";
import { TransitionEditor } from "./TransitionEditor";
import { SendTransferOfRightsButton } from "./SendTransferOfRightsButton";

const TRANSFER_OF_RIGHTS_REF = "transfer_of_rights_notice";

export default async function TransitionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");
  if (persona.kind === "gen_ed_teacher" || persona.kind === "related_service_provider") {
    redirect("/today");
  }

  const tenantId = await getActiveTenantId();
  const edges = await getTenantStoredEdges(tenantId);
  const scope = deriveVisibility(persona, edges);
  if (persona.kind !== "administrator" && !scope.studentIds.has(id)) {
    notFound();
  }

  const db = getDb();
  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      dob: students.dob,
    })
    .from(students)
    .where(and(eq(students.tenantId, tenantId), eq(students.id, id)))
    .limit(1);
  if (!student) notFound();

  const today = await getNow();
  const ageNow = ageOnDate(student.dob, today);
  const childName = student.preferredName ?? student.legalName;

  if (student.dob == null) {
    return (
      <div className="mx-auto w-full max-w-[64rem] space-y-3 px-6 py-10">
        <h1 className="text-hero font-heading text-fg-default">
          Transition planning
        </h1>
        <p className="text-body text-fg-muted">
          {childName}'s date of birth isn't on file, so age-based transition
          triggers can't be computed. Update the student record before
          recording transition consideration.
        </p>
      </div>
    );
  }

  if (!hasReachedAge(student.dob, today, 14)) {
    return (
      <div className="mx-auto w-full max-w-[64rem] space-y-3 px-6 py-10">
        <h1 className="text-hero font-heading text-fg-default">
          Transition planning
        </h1>
        <p className="text-body text-fg-muted">
          {childName} is {ageNow}. Texas transition consideration (TEC §29.011)
          applies starting at age 14 — this surface activates then.
        </p>
        <Link href={`/students/${id}`} className="text-label underline">
          Back to overview
        </Link>
      </div>
    );
  }

  const [activeVersion] = await db
    .select({
      id: iepVersions.id,
      versionNumber: iepVersions.versionNumber,
      iepId: iepVersions.iepId,
    })
    .from(iepVersions)
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(iepVersions.tenantId, tenantId),
        eq(iepVersions.approvalState, "effective"),
        eq(ieps.studentId, id),
      ),
    )
    .orderBy(desc(iepVersions.effectiveAt))
    .limit(1);

  if (!activeVersion) {
    return (
      <div className="mx-auto w-full max-w-[64rem] space-y-3 px-6 py-10">
        <h1 className="text-hero font-heading text-fg-default">
          Transition planning
        </h1>
        <p className="text-body text-fg-muted">
          {childName} doesn't have an effective IEP version yet. Finalize an
          IEP first; transition consideration attaches to it.
        </p>
        <Link href={`/students/${id}`} className="text-label underline">
          Back to overview
        </Link>
      </div>
    );
  }

  const [parentIep] = await db
    .select({ id: ieps.id, metadata: ieps.metadata })
    .from(ieps)
    .where(and(eq(ieps.tenantId, tenantId), eq(ieps.id, activeVersion.iepId)))
    .limit(1);

  const consideration =
    ((parentIep?.metadata ?? {}) as Record<string, unknown>)
      .transitionConsideration as TransitionConsiderationState | undefined;

  const studentGoals = await db
    .select({
      id: goals.id,
      domain: goals.domain,
      statement: goals.statement,
    })
    .from(goals)
    .where(
      and(
        eq(goals.tenantId, tenantId),
        eq(goals.iepVersionId, activeVersion.id),
      ),
    );

  const [existingNotice] = await db
    .select({
      id: implementationNotices.id,
      status: implementationNotices.status,
      deliveredAt: implementationNotices.deliveredAt,
    })
    .from(implementationNotices)
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        eq(implementationNotices.iepVersionId, activeVersion.id),
        eq(implementationNotices.responsibilityRef, TRANSFER_OF_RIGHTS_REF),
      ),
    )
    .limit(1);

  const isAdmin = persona.kind === "administrator";
  const canEdit = persona.kind === "case_manager" || isAdmin;
  const showFederal = hasReachedAge(student.dob, today, 16);
  const showTransferOfRights = hasReachedAge(student.dob, today, 17);

  return (
    <div className="mx-auto w-full max-w-[64rem] space-y-6 px-6 py-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Transition planning · for {childName} · age {ageNow}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {ageNow! >= 17
            ? "Transfer of rights coming up"
            : ageNow! >= 16
              ? "Postsecondary goals required"
              : "Transition consideration required"}
        </h1>
        <p className="text-body text-fg-muted">
          ARD consideration anchored to IEP v{activeVersion.versionNumber}.
          {consideration?.updatedAt
            ? ` Last updated ${new Date(consideration.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.`
            : " No consideration recorded yet."}
        </p>
      </header>

      {showTransferOfRights ? (
        <section className="space-y-2 rounded-lg border border-status-warning-border bg-status-warning-surface p-4">
          <h2 className="text-title font-heading text-status-warning-fg">
            §300.520 Transfer of rights at age of majority
          </h2>
          <p className="text-body text-status-warning-fg">
            At age 18, all educational rights under IDEA transfer from parent
            to student (with limited Texas exceptions). The LEA must inform
            the student and parent at least one year before — i.e., now.
          </p>
          {existingNotice ? (
            <p className="text-label text-status-warning-fg">
              Notice already sent on{" "}
              {existingNotice.deliveredAt
                ? new Date(existingNotice.deliveredAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                : "(pending delivery)"}
              .
            </p>
          ) : canEdit ? (
            <SendTransferOfRightsButton
              studentId={student.id}
              iepVersionId={activeVersion.id}
            />
          ) : (
            <p className="text-label text-status-warning-fg">
              Notice has not been sent. Ask the case manager to send it.
            </p>
          )}
        </section>
      ) : null}

      <TransitionEditor
        iepVersionId={activeVersion.id}
        studentId={student.id}
        canEdit={canEdit}
        showFederal={showFederal}
        initial={consideration ?? null}
        texasItems={[...TEXAS_TRANSITION_ISSUES]}
        federalItems={[...FEDERAL_POSTSECONDARY_DOMAINS]}
        goalChoices={studentGoals.map((g) => ({
          id: g.id,
          label: `${g.domain}: ${g.statement.slice(0, 60)}${g.statement.length > 60 ? "…" : ""}`,
        }))}
      />
    </div>
  );
}
