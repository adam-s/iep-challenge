import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { recordsRequests } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import {
  listStudentsMini,
  studentIdsForLegalParty,
} from "@/db/queries/disclosure-log";
import { RecordsRequestForm } from "./RecordsRequestForm";

const STATUS_LABEL: Record<string, string> = {
  received: "Received",
  producing: "Preparing your records",
  delivered: "Records sent",
  explanation_provided: "Explanation provided",
  closed: "Closed",
};

export default async function FamilyRecordsPage() {
  const persona = await getActingPersona();
  if (persona.kind !== "family") redirect("/");

  const tenantId = await getActiveTenantId();
  const now = await getNow();
  const childIds = await studentIdsForLegalParty(tenantId, persona.personId, now);
  if (childIds.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[48rem] space-y-3 px-6 py-10">
        <h1 className="text-hero font-heading text-fg-default">
          Request a copy of your child&apos;s records
        </h1>
        <p className="text-body text-fg-muted">
          We don&apos;t have any children linked to your account yet. Please
          contact your child&apos;s school to set this up.
        </p>
      </div>
    );
  }
  const children = await listStudentsMini(tenantId, childIds);

  const db = getDb();
  const requests = await db
    .select({
      id: recordsRequests.id,
      studentId: recordsRequests.studentId,
      status: recordsRequests.status,
      requestedAt: recordsRequests.requestedAt,
      responseDueAt: recordsRequests.responseDueAt,
      respondedAt: recordsRequests.respondedAt,
      requestedRecords: recordsRequests.requestedRecords,
    })
    .from(recordsRequests)
    .where(
      and(
        eq(recordsRequests.tenantId, tenantId),
        inArray(recordsRequests.studentId, childIds),
        eq(recordsRequests.requestingPartyPersonId, persona.personId),
      ),
    )
    .orderBy(desc(recordsRequests.requestedAt));

  return (
    <div className="mx-auto w-full max-w-[56rem] space-y-6 px-6 py-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          FERPA §99.10 records request
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          Request a copy of your child&apos;s records
        </h1>
        <p className="text-body text-fg-muted">
          You can ask for any part of {children.length === 1 ? "your child's" : "your children's"}{" "}
          education record — IEP, evaluation reports, discipline log, or
          everything. The school has 45 calendar days to respond, less if an
          ARD meeting is coming up.
        </p>
      </header>

      <RecordsRequestForm
        requestingPartyPersonId={persona.personId}
        children={children.map((c) => ({
          id: c.id,
          label: `${c.preferredName ?? c.legalName}${c.gradeLevel ? ` · grade ${c.gradeLevel}` : ""}`,
        }))}
      />

      <section
        aria-labelledby="my-requests"
        className="space-y-2"
      >
        <h2 id="my-requests" className="text-title font-heading text-fg-default">
          Your requests ({requests.length})
        </h2>
        {requests.length === 0 ? (
          <p className="text-body text-fg-muted">
            You haven&apos;t made a records request yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {requests.map((r) => {
              const child = children.find((c) => c.id === r.studentId);
              const scope =
                ((r.requestedRecords ?? {}) as { scope?: string }).scope ?? "—";
              const description =
                ((r.requestedRecords ?? {}) as { description?: string })
                  .description ?? null;
              return (
                <li
                  key={r.id}
                  className="rounded-md border border-border-hairline bg-bg-surface p-3"
                >
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-body font-medium text-fg-default">
                      {child?.preferredName ?? child?.legalName ?? "(child)"}
                    </span>
                    <span className="text-label text-fg-muted">
                      {prettyScope(scope)}
                    </span>
                    <span className="ml-auto rounded-sm bg-bg-surface-muted px-1.5 py-0.5 text-label font-medium text-fg-default">
                      {STATUS_LABEL[r.status] ?? r.status}
                    </span>
                  </div>
                  <p className="mt-1 font-numeric text-label text-fg-subtle">
                    Requested{" "}
                    {r.requestedAt.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    {r.responseDueAt
                      ? ` · response due ${r.responseDueAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                      : ""}
                    {r.respondedAt
                      ? ` · responded ${r.respondedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                      : ""}
                  </p>
                  {description ? (
                    <p className="mt-1 text-label text-fg-muted">{description}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <footer className="border-t border-border-hairline pt-3 text-label text-fg-muted print:hidden">
        Want to see who has already accessed your child&apos;s record?{" "}
        <Link href="/family/disclosures" className="font-medium text-fg-default underline">
          Disclosure log →
        </Link>
      </footer>
    </div>
  );
}

function prettyScope(scope: string): string {
  switch (scope) {
    case "full_record":
      return "Full record";
    case "iep_only":
      return "IEP only";
    case "evaluation_reports":
      return "Evaluation reports";
    case "discipline":
      return "Discipline records";
    case "other":
      return "Other";
    default:
      return scope;
  }
}

export const dynamic = "force-dynamic";
