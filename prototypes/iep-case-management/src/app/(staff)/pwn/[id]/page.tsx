import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { persons, priorWrittenNotices, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import {
  DisclosureCard,
  DecisionRail,
  PageHeader,
  PageShell,
  type DecisionRailItem,
} from "@/components/primitives";
import { validatePwn, spanishMandatoryRouting } from "@/lib/pwn";
import { getNow } from "@/lib/clock/now";
import { latestAdminReturn, returnNotePreview } from "@/lib/pwn/returns";
import { PwnReviewActions } from "./PwnReviewActions";
import { ArrowLeftIcon } from "lucide-react";

const TRIGGER_LABEL: Record<string, string> = {
  propose_initiate: "Propose to initiate",
  propose_change: "Propose to change",
  refuse_initiate: "Refuse to initiate",
  refuse_change: "Refuse to change",
};
const SCOPE_LABEL: Record<string, string> = {
  identification: "Identification",
  evaluation: "Evaluation",
  placement: "Placement",
  fape_provision: "FAPE provision",
};

export default async function PwnReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const persona = await getActingPersona();
  // Admin signs/returns; case manager re-opens a returned draft. Everyone
  // else has no business on this surface.
  if (persona.kind !== "administrator" && persona.kind !== "case_manager") {
    redirect("/");
  }

  const tenantId = await getActiveTenantId();
  const now = await getNow();
  const db = getDb();

  const [pwn] = await db
    .select({
      id: priorWrittenNotices.id,
      studentId: priorWrittenNotices.studentId,
      studentLegalName: students.legalName,
      studentPreferredName: students.preferredName,
      triggerEvent: priorWrittenNotices.triggerEvent,
      triggerScope: priorWrittenNotices.triggerScope,
      status: priorWrittenNotices.status,
      actionDescription: priorWrittenNotices.actionDescription,
      rationale: priorWrittenNotices.rationale,
      evaluationBasis: priorWrittenNotices.evaluationBasis,
      proceduralSafeguardsStatement:
        priorWrittenNotices.proceduralSafeguardsStatement,
      parentAssistanceSources: priorWrittenNotices.parentAssistanceSources,
      optionsConsidered: priorWrittenNotices.optionsConsidered,
      otherRelevantFactors: priorWrittenNotices.otherRelevantFactors,
      parentLanguage: priorWrittenNotices.parentLanguage,
      metadata: priorWrittenNotices.metadata,
      createdAt: priorWrittenNotices.createdAt,
      drafterId: priorWrittenNotices.draftedByPersonId,
    })
    .from(priorWrittenNotices)
    .innerJoin(students, eq(students.id, priorWrittenNotices.studentId))
    .where(
      and(
        eq(priorWrittenNotices.tenantId, tenantId),
        eq(priorWrittenNotices.id, id),
      ),
    )
    .limit(1);
  if (!pwn) notFound();

  const [drafter] = pwn.drafterId
    ? await db
        .select({ displayName: persons.displayName })
        .from(persons)
        .where(eq(persons.id, pwn.drafterId))
        .limit(1)
    : [];

  const fullDraft = {
    triggerEvent: pwn.triggerEvent,
    triggerScope: pwn.triggerScope,
    parentLanguage: pwn.parentLanguage,
    actionDescription: pwn.actionDescription ?? "",
    rationale: pwn.rationale ?? "",
    evaluationBasis: pwn.evaluationBasis,
    proceduralSafeguardsStatement: pwn.proceduralSafeguardsStatement ?? "",
    parentAssistanceSources: pwn.parentAssistanceSources ?? "",
    optionsConsidered: pwn.optionsConsidered,
    otherRelevantFactors: pwn.otherRelevantFactors ?? "",
  };
  const validation = validatePwn(fullDraft);
  const routing = spanishMandatoryRouting(pwn.parentLanguage);
  const childName = pwn.studentPreferredName ?? pwn.studentLegalName;
  const alreadyDelivered =
    pwn.status === "delivered" || pwn.status === "acknowledged";

  const meta = (pwn.metadata ?? {}) as Record<string, unknown>;
  const returnNotes = Array.isArray(meta.adminReturns)
    ? (meta.adminReturns as Array<{
        note: string;
        actorPersonId: string;
        at: string;
      }>)
    : [];
  const latestReturn = latestAdminReturn(pwn.metadata);

  const ageMs = now.getTime() - pwn.createdAt.getTime();
  const ageDays = Math.floor(ageMs / 86_400_000);
  const completeCount = validation.ok
    ? 7
    : Math.max(0, 7 - validation.reasons.length);

  const isCaseManagerRepair =
    persona.kind === "case_manager" && returnNotes.length > 0 && !alreadyDelivered;

  const railStatus = alreadyDelivered
    ? "ok"
    : isCaseManagerRepair
      ? "overdue"
      : validation.ok
        ? "info"
        : "warning";

  const adminRailItems: DecisionRailItem[] = [
    { label: "Student", value: childName },
    { label: "Drafter", value: drafter?.displayName ?? "Unknown drafter" },
    {
      label: "Draft age",
      value:
        ageDays === 0
          ? "Today"
          : `${ageDays} day${ageDays === 1 ? "" : "s"} old`,
      status: ageDays > 5 ? "warning" : "info",
    },
    {
      label: "Required fields",
      value: validation.ok ? "7 of 7 complete" : `${completeCount} of 7 complete`,
      status: validation.ok ? "ok" : "warning",
    },
    {
      label: "Language routing",
      value: routing.requiresTranslation
        ? `${languageName(pwn.parentLanguage)} copy required`
        : "English delivery",
      status: routing.requiresTranslation ? "warning" : "ok",
    },
    {
      label: "Prior returns",
      value:
        returnNotes.length === 0
          ? "None"
          : `${returnNotes.length} return${returnNotes.length === 1 ? "" : "s"}`,
      status: returnNotes.length > 0 ? "warning" : "ok",
    },
  ];

  const cmRailItems: DecisionRailItem[] = [
    { label: "Student", value: childName },
    {
      label: "Returned",
      value: latestReturn
        ? `${daysSince(new Date(latestReturn.at), now)}d ago`
        : "Recently",
      status: "overdue",
    },
    {
      label: "Return note",
      value: latestReturn ? `“${returnNotePreview(latestReturn.note, 80)}”` : "—",
      status: "warning",
    },
    {
      label: "Required fields",
      value: validation.ok ? "7 of 7 complete" : `${completeCount} of 7`,
      status: validation.ok ? "ok" : "warning",
    },
    {
      label: "Language routing",
      value: routing.requiresTranslation
        ? `${languageName(pwn.parentLanguage)} copy required`
        : "English delivery",
      status: routing.requiresTranslation ? "warning" : "ok",
    },
  ];

  const backHref = "/";
  const backLabel = isCaseManagerRepair
    ? "Today’s stewardship"
    : "Administrator overview";

  const editHref = `/pwn/new?student=${pwn.studentId}&from=${pwn.id}`;

  return (
    <PageShell density="compact">
      <nav className="text-label">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-fg-muted hover:text-fg-default hover:underline"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden /> {backLabel}
        </Link>
      </nav>

      <PageHeader
        eyebrow={`${TRIGGER_LABEL[pwn.triggerEvent]} · ${SCOPE_LABEL[pwn.triggerScope]} · for ${childName}`}
        title={
          isCaseManagerRepair
            ? `Repair ${possessive(childName)} ${SCOPE_LABEL[pwn.triggerScope].toLowerCase()} notice and resubmit?`
            : `Sign ${possessive(childName)} ${SCOPE_LABEL[pwn.triggerScope].toLowerCase()} notice?`
        }
        description={
          isCaseManagerRepair && latestReturn
            ? `Returned ${daysSince(new Date(latestReturn.at), now)} day${daysSince(new Date(latestReturn.at), now) === 1 ? "" : "s"} ago. Address the note below, then resubmit for signature.`
            : `Drafted ${drafter ? `by ${drafter.displayName} ` : ""}${ageDays === 0 ? "today" : `${ageDays} day${ageDays === 1 ? "" : "s"} ago`}. Decide whether this notice is complete enough to send to the family, or return it with a precise fix.`
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          {returnNotes.length > 0 ? (
            <section className="rounded-md border border-status-warning-border bg-status-warning-surface p-3">
              <p className="text-label font-medium text-status-warning-fg">
                {isCaseManagerRepair
                  ? "Administrator returned this draft"
                  : "Previously returned to drafter"}
              </p>
              <ul className="mt-1 space-y-1">
                {returnNotes.map((r, i) => (
                  <li key={i} className="text-label text-status-warning-fg">
                    {new Date(r.at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}{" "}
                    — {r.note}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <DisclosureCard
            audience="admin"
            headline="Proposed or refused action"
            summary={<p>{pwn.actionDescription || <em>Missing.</em>}</p>}
            citation={NOTICE_CITATION}
          />
          <DisclosureCard
            audience="admin"
            headline="Rationale and evidence"
            summary={
              <div className="space-y-3">
                <p>{pwn.rationale || <em>Missing rationale.</em>}</p>
                {pwn.evaluationBasis.length > 0 ? (
                  <ul className="space-y-1 list-disc pl-5">
                    {pwn.evaluationBasis.map((e, i) => (
                      <li key={i}>
                        <span className="font-medium">{e.kind}</span>: {e.reference}
                        {e.reviewedAt ? ` (reviewed ${e.reviewedAt})` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    <em>Missing evaluation or record basis.</em>
                  </p>
                )}
              </div>
            }
            citation={NOTICE_CITATION}
          />
          <DisclosureCard
            audience="admin"
            headline="Family-facing safeguards"
            summary={
              <div className="space-y-3">
                <p>{pwn.proceduralSafeguardsStatement || <em>Missing safeguards statement.</em>}</p>
                <p>{pwn.parentAssistanceSources || <em>Missing assistance sources.</em>}</p>
                {routing.requiresTranslation ? (
                  <p className="text-status-warning-fg">
                    {languageName(pwn.parentLanguage)} copy required before delivery.
                  </p>
                ) : null}
              </div>
            }
            citation={NOTICE_CITATION}
          />
          <DisclosureCard
            audience="admin"
            headline="Alternatives and other factors"
            summary={
              <div className="space-y-3">
                {pwn.optionsConsidered.length > 0 ? (
                  <ul className="space-y-1 list-disc pl-5">
                    {pwn.optionsConsidered.map((o, i) => (
                      <li key={i}>
                        <span className="font-medium">{o.option}</span> — rejected
                        because {o.reasonRejected}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    <em>Missing alternatives considered.</em>
                  </p>
                )}
                <p>{pwn.otherRelevantFactors || <em>No other factors recorded.</em>}</p>
              </div>
            }
            citation={NOTICE_CITATION}
          />
        </div>

        {isCaseManagerRepair ? (
          <DecisionRail
            title="Repair status"
            status={railStatus}
            items={cmRailItems}
          >
            <div className="space-y-2">
              <Link
                href={editHref}
                className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-fg-default px-3 py-2 text-body font-medium text-bg-default hover:opacity-90"
              >
                Open draft to edit
              </Link>
              <p className="text-label text-fg-muted">
                Resubmits for signature when you mark the draft ready again.
              </p>
            </div>
          </DecisionRail>
        ) : (
          <DecisionRail
            title="Review status"
            status={railStatus}
            items={adminRailItems}
          >
            <PwnReviewActions
              pwnId={pwn.id}
              studentId={pwn.studentId}
              alreadyDelivered={alreadyDelivered}
              canDeliver={validation.ok}
              blockedReason={
                validation.ok
                  ? undefined
                  : `${validation.reasons.length} required field${validation.reasons.length === 1 ? "" : "s"} still need work.`
              }
            />
          </DecisionRail>
        )}
      </div>
    </PageShell>
  );
}

const NOTICE_CITATION = {
  ref: "34 CFR 300.503(b)",
  text: "Prior written notice must describe the action, explain why, cite the evaluation basis, include procedural safeguards, assistance sources, options considered, and other relevant factors.",
};

function possessive(name: string): string {
  return name.endsWith("s") ? `${name}'` : `${name}'s`;
}

function languageName(code: string): string {
  const norm = code.toLowerCase().slice(0, 2);
  if (norm === "es") return "Spanish";
  if (norm === "en") return "English";
  return norm.toUpperCase();
}

function daysSince(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 86_400_000));
}
