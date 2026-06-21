import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import { listStudentsNeedingSurrogate } from "@/db/queries/surrogate-needs";
import { SurrogateAppointmentForm } from "./SurrogateAppointmentForm";

export default async function SurrogateAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  const persona = await getActingPersona();
  if (persona.kind !== "administrator") redirect("/");

  const tenantId = await getActiveTenantId();
  const now = await getNow();
  const sp = await searchParams;

  const candidates = await listStudentsNeedingSurrogate(tenantId, now);
  const prefilledStudentId =
    sp.studentId && candidates.some((c) => c.studentId === sp.studentId)
      ? sp.studentId
      : null;

  return (
    <div className="mx-auto w-full max-w-[48rem] space-y-6 px-6 py-6">
      <nav className="text-label">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-fg-muted hover:text-fg-default hover:underline"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden /> Back to admin
        </Link>
      </nav>

      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          §300.519 surrogate-parent appointment
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          Appoint a surrogate parent
        </h1>
        <p className="text-body text-fg-muted">
          The LEA must appoint a surrogate within a reasonable time after
          determining that no parent is available. The appointment grants
          full IDEA decision-making rights (consent, notice, ARDs, records).
        </p>
      </header>

      {candidates.length === 0 ? (
        <p className="rounded-md border border-status-ok-border bg-status-ok-surface p-3 text-body text-status-ok-fg">
          No students currently need a surrogate. All active students have a
          fully-vetted legal party on file.
        </p>
      ) : (
        <SurrogateAppointmentForm
          candidates={candidates.map((c) => ({
            id: c.studentId,
            label: `${c.preferredName ?? c.studentName}${c.gradeLevel ? ` · grade ${c.gradeLevel}` : ""}${c.daysWithoutActiveParty != null ? ` · ${c.daysWithoutActiveParty}d without party` : " · never on file"}`,
          }))}
          prefilledStudentId={prefilledStudentId}
        />
      )}
    </div>
  );
}

export const dynamic = "force-dynamic";
