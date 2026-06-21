import { Flag } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { caseManagerNav } from "../../../lib/case-manager-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// OBL-024 (interim revision triggers) — caseload-wide list of every
// goal a teacher or specialist has flagged for revision at the next
// ARD. The flag is a lightweight workflow signal (no PWN, no
// amendment); this surface lets the case manager triage the queue
// before the next meeting agenda gets built.

export default async function FlaggedGoalsPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const iepRows = studentIds.length
    ? await services.ieps.listForStudents(services.db, studentIds)
    : [];
  const versionIds = iepRows.map((r) => r.version.id);
  const flagged = versionIds.length
    ? await services.ieps.listFlaggedGoalsForVersions(services.db, versionIds)
    : [];

  // Look up student names by walking the iepRows; version → student.
  const studentByVersion = new Map<string, string>();
  for (const r of iepRows) studentByVersion.set(r.version.id, r.iep.studentId);
  const students = studentIds.length
    ? await services.students.listStudentsById(services.db, studentIds)
    : [];
  const studentNameById = new Map(
    students.map((s) => [s.id, `${s.givenName} ${s.familyName}`.trim()]),
  );

  return (
    <AppShell persona={persona} nav={caseManagerNav}>
      <PageHeader
        eyebrow="Case manager · Goals to revisit"
        title="Goals flagged for revision."
        description={`${flagged.length} goal${flagged.length === 1 ? "" : "s"} on your caseload waiting for the next plan meeting agenda.`}
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <p
          className="rounded-md border px-3 py-2 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "var(--shell-canvas)",
            color: "var(--shell-muted)",
          }}
        >
          34 CFR §300.324(b)(1)(ii) — the plan committee must revise the
          individualized education program as appropriate to address a lack
          of expected progress, new evaluation results, parent-supplied
          information, anticipated needs, or other matters. A flagged goal
          is a teacher/specialist signal that one of those conditions
          applies; the case manager decides whether to schedule an
          amendment-without-meeting or surface the change at the next meeting.
        </p>

        {flagged.length === 0 ? (
          <div className="mt-6">
            <EmptyRow label="No goals on your caseload are flagged for revision right now." />
          </div>
        ) : (
          <ul
            className="mt-6 overflow-hidden rounded-lg border bg-white"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            {flagged.map((g, i) => {
              const studentId = studentByVersion.get(g.iepVersionId) ?? "";
              const studentName =
                studentNameById.get(studentId) ?? "Unknown student";
              return (
                <li
                  key={g.id}
                  className="px-4 py-3"
                  style={{
                    borderTop:
                      i === 0 ? "none" : "1px solid var(--shell-hairline)",
                  }}
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/case-manager/students/${studentId}`}
                        className="text-sm font-medium hover:underline"
                        style={{ color: "var(--shell-ink)" }}
                      >
                        {studentName}
                      </Link>
                      <div
                        className="mt-0.5 text-[10px] uppercase tracking-[0.06em]"
                        style={{ color: "var(--shell-muted)" }}
                      >
                        Domain: {g.domain}
                      </div>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
                      style={{ background: "#fbf3e0", color: "#7a5a17" }}
                    >
                      <Flag size={10} strokeWidth={2} />
                      Flagged{" "}
                      {g.flaggedForRevisionAt
                        ? g.flaggedForRevisionAt.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })
                        : ""}
                    </span>
                  </div>
                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {g.statement}
                  </p>
                  {g.flagReason ? (
                    <p
                      className="mt-2 rounded-md border px-3 py-2 text-xs"
                      style={{
                        borderColor: "rgba(122,90,23,0.32)",
                        background: "#fdf9ec",
                        color: "#7a5a17",
                      }}
                    >
                      <strong className="mr-1">Reason:</strong> {g.flagReason}
                    </p>
                  ) : null}
                  <div className="mt-3">
                    <Link
                      href={`/case-manager/students/${studentId}/goals/${g.id}/edit`}
                      className="text-xs font-medium"
                      style={{ color: "var(--shell-accent)" }}
                    >
                      Open goal editor →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
