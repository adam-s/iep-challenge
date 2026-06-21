import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import {
  getMdrById,
  listIncidentsForStudent,
} from "@/db/queries/discipline";
import {
  DisclosureCard,
  PageHeader,
  PageShell,
  StudentHeaderBar,
} from "@/components/primitives";
import {
  AdminReviewRail,
  type AdminReviewRailItem,
  type AdminReviewRailStatus,
} from "../../admin/AdminReviewRail";
import { ManifestActions } from "./ManifestActions";

const REASON_LABEL: Record<string, string> = {
  behavioral_infraction: "Behavioral infraction",
  code_of_conduct_violation: "Code of conduct violation",
  weapons: "Weapons (special circumstance)",
  drugs: "Controlled substance (special circumstance)",
  serious_bodily_injury: "Serious bodily injury (special circumstance)",
  threat: "Threat",
  other: "Other",
};

const PLACEMENT_LABEL: Record<string, string> = {
  in_placement: "In placement",
  removed_short_term: "Short-term removal",
  tracking_with_services: "Tracking with services (day-11+)",
  stay_put_in_iaes: "Stay-put in IAES",
  expelled: "Expelled",
};

export default async function ManifestationDeterminationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const persona = await getActingPersona();
  // Admin signs; case manager may read + return-with-note. Family redirected.
  if (persona.kind === "family") redirect("/family");
  if (persona.kind !== "administrator" && persona.kind !== "case_manager") {
    redirect("/");
  }

  const tenantId = await getActiveTenantId();
  const asOf = await getNow();
  const mdr = await getMdrById(tenantId, id);
  if (!mdr) notFound();

  const incidents = await listIncidentsForStudent(tenantId, mdr.studentId);
  const cumulativeDays = incidents.reduce(
    (sum, i) => sum + i.durationSchoolDays,
    0,
  );

  const childName = mdr.studentPreferredName ?? mdr.studentLegalName;
  const deadlineDate = new Date(mdr.deadlineAt + "T00:00:00Z");
  const daysUntilDeadline = Math.floor(
    (deadlineDate.getTime() - asOf.getTime()) / 86_400_000,
  );
  const overdue = mdr.outcome === "pending" && daysUntilDeadline < 0;
  const alreadySigned = mdr.outcome !== "pending";

  const meta = (mdr.metadata ?? {}) as Record<string, unknown>;
  const returnNotes = Array.isArray(meta.returnNotes)
    ? (meta.returnNotes as Array<{
        note: string;
        actorPersonId: string;
        at: string;
      }>)
    : [];

  const planStatusLabel = alreadySigned
    ? `Manifestation: ${mdr.outcome === "yes_manifestation" ? "Yes - caused by disability" : "No manifestation"}${mdr.heldAt ? ` · held ${mdr.heldAt}` : ""}`
    : overdue
      ? `MDR pending · ${Math.abs(daysUntilDeadline)} day${Math.abs(daysUntilDeadline) === 1 ? "" : "s"} overdue`
      : `MDR pending · due in ${daysUntilDeadline} day${daysUntilDeadline === 1 ? "" : "s"}`;

  const railStatus: AdminReviewRailStatus = alreadySigned
    ? "ok"
    : overdue
      ? "overdue"
      : daysUntilDeadline <= 2
        ? "warning"
        : "info";
  const deadlineLabel = overdue
    ? `${Math.abs(daysUntilDeadline)} day${Math.abs(daysUntilDeadline) === 1 ? "" : "s"} overdue`
    : daysUntilDeadline === 0
      ? "Due today"
      : `${daysUntilDeadline} day${daysUntilDeadline === 1 ? "" : "s"} left`;
  const meetingStatus = mdr.heldAt
    ? `Held ${mdr.heldAt}`
    : mdr.meetingScheduledAt
      ? `Scheduled ${formatDateTime(mdr.meetingScheduledAt)}`
      : "Meeting not scheduled";
  const railItems: AdminReviewRailItem[] = [
    { label: "Student", value: childName },
    {
      label: "Placement-change date",
      value: formatDateOnly(mdr.placementChangeDecisionAt),
    },
    { label: "MDR deadline", value: deadlineLabel, status: railStatus },
    {
      label: "Cumulative removals",
      value: `${cumulativeDays} school day${cumulativeDays === 1 ? "" : "s"}`,
      status: cumulativeDays >= 10 ? "warning" : "info",
    },
    {
      label: "Meeting status",
      value: meetingStatus,
      status: mdr.heldAt ? "ok" : "warning",
    },
    {
      label: "Outcome",
      value: outcomeLabel(mdr.outcome),
      status: alreadySigned ? "ok" : "info",
    },
  ];
  const backHref = persona.kind === "administrator" ? "/" : "/discipline";
  const backLabel = persona.kind === "administrator"
    ? "Administrator overview"
    : "Discipline board";

  return (
    <div className="space-y-6">
      <StudentHeaderBar
        name={childName}
        subtitle={`Manifestation determination - placement-change decision ${mdr.placementChangeDecisionAt}`}
        gradeLevel={mdr.gradeLevel}
        schoolName={mdr.schoolName}
        primaryLanguage={mdr.primaryLanguage}
        planStatus={planStatusLabel}
        alerts={
          overdue
            ? [
                {
                  kind: "overdue",
                  label: `MDR deadline missed by ${Math.abs(daysUntilDeadline)} day${Math.abs(daysUntilDeadline) === 1 ? "" : "s"}`,
                },
              ]
            : []
        }
      />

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
          eyebrow={`Manifestation determination · for ${childName}`}
          title={
            alreadySigned
              ? `${possessive(childName)} manifestation decision is recorded.`
              : `Record ${possessive(childName)} manifestation decision?`
          }
          description="Decide whether the conduct was a manifestation, record the outcome, and make the follow-up obligations explicit before this leaves the administrator queue."
        />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-4">
            {returnNotes.length > 0 ? (
              <section className="rounded-md border border-status-warning-border bg-status-warning-surface p-3">
                <p className="text-label font-medium text-status-warning-fg">
                  Previously returned to case manager
                </p>
                <ul className="mt-1 space-y-1">
                  {returnNotes.map((r, i) => (
                    <li key={i} className="text-label text-status-warning-fg">
                      {new Date(r.at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}{" "}
                      - {r.note}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="rounded-lg border border-border-hairline bg-bg-surface p-4">
              <div className="space-y-1">
                <p className="text-label uppercase tracking-wide text-fg-subtle">
                  Decision aid
                </p>
                <h2 className="text-title font-heading text-fg-default">
                  Answer both manifestation questions on the record.
                </h2>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-md border border-border-hairline bg-bg-muted/35 p-3">
                  <p className="text-body font-medium text-fg-default">
                    Related to disability?
                  </p>
                  <p className="mt-1 text-label text-fg-muted">
                    Review eligibility, present levels, behavior supports, and
                    whether the conduct has a direct and substantial relationship
                    to the student&apos;s disability.
                  </p>
                </div>
                <div className="rounded-md border border-border-hairline bg-bg-muted/35 p-3">
                  <p className="text-body font-medium text-fg-default">
                    Direct result of failure to implement the IEP?
                  </p>
                  <p className="mt-1 text-label text-fg-muted">
                    Check service delivery, accommodation implementation, and
                    support-of-record attestations. A yes answer makes the
                    conduct a manifestation.
                  </p>
                </div>
              </div>
            </section>

            <DisclosureCard
              audience="admin"
              headline="Incident history and removal pattern"
              summary={
                incidents.length === 0 ? (
                  <p>
                    <em>No incidents on file.</em>
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {incidents.map((i) => (
                      <li
                        key={i.id}
                        className="border-l-2 border-border-hairline pl-3"
                      >
                        <p className="text-body text-fg-default">
                          <span className="font-numeric">
                            {formatDateOnly(i.incidentDate)}
                          </span>{" "}
                          · {i.durationSchoolDays} day
                          {i.durationSchoolDays === 1 ? "" : "s"} ·{" "}
                          {REASON_LABEL[i.reason] ?? i.reason}
                        </p>
                        <p className="text-label text-fg-muted">
                          {PLACEMENT_LABEL[i.placementState] ?? i.placementState}
                          {i.servicesProvidedFromDay11
                            ? " · day-11 services recorded"
                            : ""}
                        </p>
                        {i.reasonDescription ? (
                          <p className="text-label text-fg-muted">
                            {i.reasonDescription}
                          </p>
                        ) : null}
                        {i.similarBehaviorFlag || i.similarCircumstancesFlag ? (
                          <p className="text-label text-fg-subtle">
                            Pattern flags: {[
                              i.similarBehaviorFlag ? "similar behavior" : null,
                              i.similarCircumstancesFlag
                                ? "similar circumstances"
                                : null,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                )
              }
            />

            <DisclosureCard
              audience="admin"
              headline="Follow-up tied to the selected outcome"
              summary={
                <div className="space-y-3">
                  <p>
                    If conduct was a manifestation, the team must address FBA,
                    BIP, and return-placement steps unless an exception or parent
                    agreement applies.
                  </p>
                  <p>
                    If conduct was not a manifestation, the discipline path may
                    continue, but services and access to progress in the general
                    curriculum still need to stay visible.
                  </p>
                </div>
              }
              citation={{
                ref: "34 CFR 300.530(e)-(f)",
                text: "The team determines whether conduct was related to disability or implementation failure, then completes required behavioral follow-up when conduct is a manifestation.",
              }}
            />

            <section className="rounded-lg border border-border-hairline bg-bg-surface p-4">
              <h2 className="text-title font-heading text-fg-default">
                What happens next
              </h2>
              {alreadySigned ? (
                <div className="mt-2 text-body text-fg-muted">
                  <p className="font-medium text-fg-default">
                    {outcomeLabel(mdr.outcome)}{mdr.heldAt ? ` · held ${mdr.heldAt}` : ""}
                  </p>
                  {mdr.rationale ? (
                    <p className="mt-2 whitespace-pre-wrap">{mdr.rationale}</p>
                  ) : null}
                  <p className="mt-2 text-label">
                    FBA conducted: {mdr.fbaConducted ? "Yes" : "No"} · BIP
                    reviewed: {mdr.bipReviewed ? "Yes" : "No"}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-body text-fg-muted">
                  Signing records the MDR outcome, clears the administrator
                  decision, and leaves any FBA/BIP follow-up visible for the
                  responsible team.
                </p>
              )}
            </section>
          </div>

          <AdminReviewRail
            title="MDR status"
            status={railStatus}
            items={railItems}
          >
            {alreadySigned ? (
              <section className="rounded-md border border-status-ok-border bg-status-ok-surface p-3 text-label text-status-ok-fg">
                Recorded outcome is locked to the audit trail for this prototype.
              </section>
            ) : (
              <ManifestActions
                mdrId={mdr.id}
                canSign={persona.kind === "administrator"}
              />
            )}
          </AdminReviewRail>
        </div>
      </PageShell>
    </div>
  );
}

function outcomeLabel(outcome: string): string {
  if (outcome === "yes_manifestation") return "Manifestation found";
  if (outcome === "no_manifestation") return "No manifestation";
  return "Pending decision";
}

function possessive(name: string): string {
  return name.endsWith("s") ? `${name}'` : `${name}'s`;
}

function formatDateOnly(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(d: Date): string {
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
