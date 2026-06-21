import { DisclosureCard } from "@iep/ui";
import { UserPlus } from "lucide-react";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";
import { AppointForm } from "./appoint-form";

// OBL-046 / 34 CFR §300.519 — surrogate-parent appointment queue.
// Admin reads the list of students with no canonical legal party on
// file and can appoint a surrogate in the inline form. Each row
// represents one child the LEA must act on within a reasonable time.

export default async function SurrogateQueuePage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const allStudents = await services.students.listStudents(services.db);
  const studentIds = allStudents.map((s) => s.id);
  const needing = studentIds.length
    ? await services.surrogate.listStudentsNeeding(services.db, studentIds)
    : [];

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Surrogate parents"
        title="Children who need a surrogate parent."
        description={`${needing.length} student${needing.length === 1 ? "" : "s"} without a canonical legal party on file.`}
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <p
          className="rounded-md border px-3 py-2 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "var(--shell-canvas)",
            color: "var(--shell-muted)",
          }}
        >
          When no parent can be identified, the parent's whereabouts are
          unknown despite reasonable efforts, the student is a ward of
          the State, or the student is an unaccompanied homeless youth,
          the local education agency (LEA) must appoint a surrogate
          within a reasonable time. Appointee gets a scoped guardian
          role plus a surrogate-parent assignment on the rights graph;
          downstream consent, prior-written-notice, and disclosure
          gates inherit automatically.
        </p>

        {needing.length === 0 ? (
          <div className="mt-6">
            <EmptyRow label="Every student on file has a canonical legal party. No surrogate appointments needed." />
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {needing.map((s) => (
              <li key={s.studentId}>
                <article
                  className="rounded-lg border bg-white p-5"
                  style={{ borderColor: "var(--shell-hairline)" }}
                >
                  <header className="flex items-baseline justify-between gap-3">
                    <div>
                      <div
                        className="text-sm font-medium"
                        style={{ color: "var(--shell-ink)" }}
                      >
                        {s.studentName}
                      </div>
                      {s.daysWithoutActiveParty !== null ? (
                        <div
                          className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
                          style={{ color: "var(--shell-muted)" }}
                        >
                          {s.daysWithoutActiveParty}d without an active legal party
                        </div>
                      ) : null}
                    </div>
                    <span
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
                      style={{ background: "#fbf3e0", color: "#7a5a17" }}
                    >
                      <UserPlus size={10} strokeWidth={2} />
                      No legal party
                    </span>
                  </header>
                  <AppointForm studentId={s.studentId} />
                </article>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-9">
          <DisclosureCard
            audience="admin"
            headline="Why this queue exists"
            summary={
              <span>
                Federal law requires the district to assign a surrogate
                parent when no parent can be identified or located, the
                student is a ward of the State, or the student is an
                unaccompanied homeless youth.
              </span>
            }
            citation={{
              ref: "34 CFR §300.519 · OBL-046",
              text: "Each public agency must ensure that the rights of a child are protected when — (1) No parent (as defined in §300.30) can be identified; (2) The public agency, after reasonable efforts, cannot locate a parent; (3) The child is a ward of the State under the laws of that State; or (4) The child is an unaccompanied homeless youth as defined in section 725(6) of the McKinney-Vento Homeless Assistance Act.",
            }}
          />
        </div>
      </div>
    </AppShell>
  );
}
