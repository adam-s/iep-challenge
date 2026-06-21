import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { ardDecisions, persons, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getArdById, prettyArdSubtype } from "@/db/queries/ards";
import { PrintHeader } from "../../../print/PrintHeader";

const SPECIAL_FACTOR_LABELS: Record<string, string> = {
  behavior: "Behavior impedes learning",
  lep_language: "Limited English proficiency",
  braille: "Braille needs",
  deaf_hh_communication: "Deaf / hard-of-hearing communication",
  assistive_technology: "Assistive technology",
};

/**
 * ARD packet — paginated agenda + attendance + special factors + decisions
 * in one printable artifact. Texas day-of-meeting workflow.
 */
export default async function ArdPacketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const ard = await getArdById(tenantId, id);
  if (!ard) notFound();

  const db = getDb();
  const [studentMeta] = await db
    .select({ dob: students.dob, gradeLevel: students.gradeLevel })
    .from(students)
    .where(eq(students.id, ard.studentId))
    .limit(1);

  const decisions = await db
    .select()
    .from(ardDecisions)
    .where(
      and(
        eq(ardDecisions.tenantId, tenantId),
        eq(ardDecisions.meetingId, id),
      ),
    )
    .orderBy(asc(ardDecisions.decidedAt));

  const personIds = ard.participants.map((p) => p.personId);
  const personRows = personIds.length
    ? await db
        .select({ id: persons.id, displayName: persons.displayName })
        .from(persons)
        .where(eq(persons.tenantId, tenantId))
    : [];
  const nameById = new Map(personRows.map((p) => [p.id, p.displayName]));

  return (
    <article className="mx-auto w-full max-w-[8.5in] space-y-5 px-6 py-8 print:px-0 print:py-0">
      <PrintHeader
        studentLegalName={ard.studentName}
        dob={studentMeta?.dob ?? null}
        gradeLevel={studentMeta?.gradeLevel ?? null}
        documentLabel={prettyArdSubtype(ard.subtype)}
        documentDate={ard.scheduledAt ?? ard.heldAt}
      />
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          ARD packet · {prettyArdSubtype(ard.subtype)}
        </p>
        <h1 className="text-title font-heading text-fg-default">
          {ard.studentPreferredName ?? ard.studentName}
        </h1>
        <p className="text-label text-fg-muted">
          {ard.scheduledAt
            ? `Scheduled: ${ard.scheduledAt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}`
            : "Not yet scheduled"}
          {ard.heldAt
            ? ` · Held: ${ard.heldAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
            : ""}
        </p>
      </header>

      <section className="break-inside-avoid">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Attendance + agreement
        </h2>
        {ard.participants.length === 0 ? (
          <p className="mt-1 text-body text-fg-default">—</p>
        ) : (
          <table className="mt-1 w-full border-collapse text-label text-fg-default">
            <thead>
              <tr className="border-b border-border-default">
                <th className="py-1 text-left">Member</th>
                <th className="py-1 text-left">Role</th>
                <th className="py-1 text-left">Position</th>
                <th className="py-1 text-left">Signature / excusal</th>
              </tr>
            </thead>
            <tbody>
              {ard.participants.map((p) => (
                <tr key={p.personId} className="border-b border-border-hairline">
                  <td className="py-1">{nameById.get(p.personId) ?? "—"}</td>
                  <td className="py-1">{p.role ?? "—"}</td>
                  <td className="py-1">{p.agreement ?? "—"}</td>
                  <td className="py-1">
                    {p.signatureAt
                      ? `Signed ${new Date(p.signatureAt).toLocaleDateString()}`
                      : p.excusedAt
                        ? `Excused${p.excusedInputProvided ? " (with input)" : ""}`
                        : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="break-inside-avoid">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Special factors considered (OBL-045)
        </h2>
        <ul className="mt-1 space-y-1 text-body text-fg-default">
          {Object.entries(SPECIAL_FACTOR_LABELS).map(([k, label]) => {
            const f = ard.specialFactorsConsidered[k];
            return (
              <li key={k}>
                <span className="font-medium">
                  {f?.considered ? "✓" : "·"} {label}
                </span>
                {f?.rationale ? (
                  <span className="text-fg-muted"> — {f.rationale}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="break-inside-avoid">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Decisions
        </h2>
        {decisions.length === 0 ? (
          <p className="mt-1 text-body text-fg-default">No decisions recorded.</p>
        ) : (
          <ol className="mt-1 space-y-3 text-body text-fg-default">
            {decisions.map((d, i) => (
              <li key={d.id}>
                <p className="font-medium">
                  {i + 1}. {d.kind.replace(/_/g, " ")}
                </p>
                <p className="whitespace-pre-line">{d.narrative}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="break-inside-avoid pt-6">
        <h2 className="text-label uppercase tracking-wide text-fg-subtle">
          Signatures
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-6 text-label text-fg-default">
          {ard.participants.map((p) => (
            <div key={p.personId}>
              <div className="border-b border-black pb-6" aria-hidden />
              <p className="mt-1 uppercase tracking-wide text-fg-subtle">
                {nameById.get(p.personId) ?? "—"} · {p.role ?? "member"}
              </p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
