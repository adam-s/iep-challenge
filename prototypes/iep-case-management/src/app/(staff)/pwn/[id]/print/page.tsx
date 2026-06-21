import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { priorWrittenNotices, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { PrintHeader } from "../../../print/PrintHeader";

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

/**
 * Print-only view of a Prior Written Notice. Renders the same 7-field
 * structure (action, rationale, options, evaluation basis, other factors,
 * safeguards, assistance) without any chrome — what a parent receives on
 * paper.
 */
export default async function PwnPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [pwn] = await db
    .select({
      id: priorWrittenNotices.id,
      triggerEvent: priorWrittenNotices.triggerEvent,
      triggerScope: priorWrittenNotices.triggerScope,
      actionDescription: priorWrittenNotices.actionDescription,
      rationale: priorWrittenNotices.rationale,
      evaluationBasis: priorWrittenNotices.evaluationBasis,
      proceduralSafeguardsStatement:
        priorWrittenNotices.proceduralSafeguardsStatement,
      parentAssistanceSources: priorWrittenNotices.parentAssistanceSources,
      optionsConsidered: priorWrittenNotices.optionsConsidered,
      otherRelevantFactors: priorWrittenNotices.otherRelevantFactors,
      createdAt: priorWrittenNotices.createdAt,
      studentLegalName: students.legalName,
      dob: students.dob,
      gradeLevel: students.gradeLevel,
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

  const headline = `${TRIGGER_LABEL[pwn.triggerEvent] ?? pwn.triggerEvent} · ${SCOPE_LABEL[pwn.triggerScope] ?? pwn.triggerScope}`;
  return (
    <article className="mx-auto w-full max-w-[8.5in] space-y-5 px-6 py-8 print:px-0 print:py-0">
      <PrintHeader
        studentLegalName={pwn.studentLegalName}
        dob={pwn.dob}
        gradeLevel={pwn.gradeLevel}
        documentLabel="Prior Written Notice"
        documentDate={pwn.createdAt}
      />
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Prior Written Notice · 34 CFR §300.503
        </p>
        <h1 className="text-title font-heading text-fg-default">{headline}</h1>
      </header>

      <Section label="Action proposed or refused" body={pwn.actionDescription} />
      <Section label="Rationale" body={pwn.rationale} />
      <ListSection
        label="Options considered and reasons rejected"
        items={pwn.optionsConsidered as unknown as Array<{ option: string; rejection_reason: string }>}
        render={(o) => (
          <div>
            <p className="font-medium">{o.option}</p>
            <p className="text-fg-muted">{o.rejection_reason}</p>
          </div>
        )}
      />
      <ListSection
        label="Evaluation basis"
        items={pwn.evaluationBasis as unknown as Array<string>}
        render={(s) => <p>{s}</p>}
      />
      <Section label="Other relevant factors" body={pwn.otherRelevantFactors} />
      <Section
        label="Procedural safeguards"
        body={pwn.proceduralSafeguardsStatement}
      />
      <ListSection
        label="Where to get help understanding this notice"
        items={pwn.parentAssistanceSources as unknown as Array<string>}
        render={(s) => <p>{s}</p>}
      />
    </article>
  );
}

function Section({ label, body }: { label: string; body: string | null }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="text-label uppercase tracking-wide text-fg-subtle">
        {label}
      </h2>
      <p className="mt-1 whitespace-pre-line text-body text-fg-default">
        {body || "—"}
      </p>
    </section>
  );
}

function ListSection<T>({
  label,
  items,
  render,
}: {
  label: string;
  items: T[] | null;
  render: (item: T) => React.ReactNode;
}) {
  return (
    <section className="break-inside-avoid">
      <h2 className="text-label uppercase tracking-wide text-fg-subtle">
        {label}
      </h2>
      {!items || items.length === 0 ? (
        <p className="mt-1 text-body text-fg-default">—</p>
      ) : (
        <ul className="mt-1 space-y-2 text-body text-fg-default">
          {items.map((it, i) => (
            <li key={i}>{render(it)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
