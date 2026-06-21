import { DisclosureCard } from "@iep/ui";
import { FamilyShell } from "../../../components/shell/family-shell";
import { getServices } from "../../../lib/composition";
import { parentNav } from "../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";
import { RecordsRequestForm } from "./form";

export default async function RecordsRequestPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const students = studentIds.length
    ? await services.students.listStudentsById(services.db, studentIds)
    : [];
  const studentOptions = students.map((s) => ({
    id: s.id,
    name: `${s.givenName} ${s.familyName}`.trim(),
  }));

  const previousRequests =
    (await services.recordsRequests.listForPerson(
      services.db,
      persona.personId,
    )) ?? [];

  return (
    <FamilyShell persona={persona} nav={parentNav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <header className="mb-7">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Records
          </div>
          <h1
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 28 }}
          >
            Ask to see your child's records.
          </h1>
          <p
            className="mt-2 text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            You have the right to see, ask for copies of, and ask
            questions about any record the school keeps about your child.
            Pick what you'd like to see — the school has 45 days to
            share, sooner if you have a meeting coming up.
          </p>
        </header>

        <div className="mb-7">
          <DisclosureCard
            audience="family"
            headline="Your right to see your child's school records"
            summary={
              <>
                The school has 45 days to give you what you ask for, and
                they have to give it before any meeting about your child.
              </>
            }
            citation={{
              ref: "34 CFR §300.613 / OBL-047",
              text: 'Each participating agency must permit parents to inspect and review any education records relating to their children that are collected, maintained, or used by the agency under this part. The agency must comply with a request without unnecessary delay and before any meeting regarding an IEP, or any hearing pursuant to §300.507 or §§300.530 through 300.532, or resolution session pursuant to §300.510, and in no case more than 45 days after the request has been made.',
            }}
          />
        </div>

        <RecordsRequestForm students={studentOptions} />

        {previousRequests.length > 0 ? (
          <section className="mt-10">
            <h2
              className="text-sm font-semibold"
              style={{ color: "var(--shell-ink)" }}
            >
              Your past requests ({previousRequests.length})
            </h2>
            <ul
              className="mt-3 overflow-hidden rounded-lg border bg-white"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              {previousRequests.map((r, i) => {
                const requested = r.requestedRecords as {
                  scope?: string;
                  description?: string;
                };
                return (
                  <li
                    key={r.id}
                    className="flex items-baseline gap-4 px-4 py-3 text-sm"
                    style={{
                      borderTop:
                        i === 0 ? "none" : "1px solid var(--shell-hairline)",
                    }}
                  >
                    <span
                      className="font-mono text-[11px] tabular-nums shrink-0"
                      style={{ color: "var(--shell-muted)", width: 96 }}
                    >
                      {r.requestedAt.toISOString().slice(0, 10)}
                    </span>
                    <span style={{ color: "var(--shell-ink)" }}>
                      {scopeLabel(requested.scope)}
                    </span>
                    <span
                      className="ml-auto rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
                      style={{
                        background:
                          r.status === "received" || r.status === "producing"
                            ? "#fbf3e0"
                            : "#eaf7f0",
                        color:
                          r.status === "received" || r.status === "producing"
                            ? "#7a5a17"
                            : "#1f6b3a",
                      }}
                    >
                      {r.status.replaceAll("_", " ")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </FamilyShell>
  );
}

// Family-voice mirror of the SCOPE_OPTIONS values in form.tsx. The
// persisted value is a stable enum string ("iep_history",
// "full_record"); rendering it raw on the past-requests list leaks the
// internal vocabulary. Falls back to a softened version of the raw
// value if a future scope ships without a label.
function scopeLabel(scope: string | undefined): string {
  switch (scope) {
    case "full_record":
      return "Everything in my child's file";
    case "evaluations":
      return "Evaluation reports";
    case "iep_history":
      return "Plans on file (current and past)";
    case "progress_reports":
      return "Progress reports";
    case "discipline":
      return "Discipline records";
    case "other":
      return "Something else";
    case undefined:
      return "—";
    default:
      return scope.replaceAll("_", " ");
  }
}
