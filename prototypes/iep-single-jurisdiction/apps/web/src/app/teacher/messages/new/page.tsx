import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona, requirePersonaKind } from "../../../../lib/persona";
import { teacherNav as nav } from "../../../../lib/teacher-nav";
import { startTeacherThreadAction } from "./actions";

// Teacher "Start a note to the plan team" surface. Until this route
// existed, only admins could INITIATE a new thread.
//
// Teachers always open a plan_team thread — not a 1:1 to the
// student's parent. FERPA-aligned practice keeps the CM in the loop on
// any home-school correspondence about an IEP student; a teacher 1:1
// to a parent would route around that. The plan_team thread already
// includes the CM by audience-resolution, so the teacher gets a
// channel to the home AND the CM in one move.
//
// The legal-floor audience-resolution is enforced inside
// services.messages.ensurePlanTeamThread — this route is just the
// routing layer. Defense-in-depth is the scope.studentIds gate, which
// refuses a POST that names a student outside the teacher's roster.

export default async function NewTeacherThreadPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "case_manager", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  const studentIds = Array.from(scope.studentIds);
  const students =
    studentIds.length > 0
      ? await services.students.listStudentsById(services.db, studentIds)
      : [];
  students.sort((a, b) => {
    const fa = a.familyName.localeCompare(b.familyName);
    if (fa !== 0) return fa;
    return a.givenName.localeCompare(b.givenName);
  });

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher · Messages"
        title="Start a note to the plan team"
        description="Open a thread with the student's IEP team — guardians, case manager, specialists, and the other teachers."
      />
      <div
        className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <Link
          href="/teacher/messages"
          className="inline-flex items-center gap-1 text-sm"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeftIcon className="size-3" aria-hidden />
          Back to inbox
        </Link>

        {students.length === 0 ? (
          <EmptyRosterState />
        ) : (
          <form
            action={startTeacherThreadAction}
            className="mt-6 rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <label
              htmlFor="studentId"
              className="text-[11px] font-medium uppercase tracking-[0.06em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Student
            </label>
            <select
              id="studentId"
              name="studentId"
              required
              className="mt-1.5 w-full rounded-md border bg-white px-3 py-1.5 text-sm"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-ink)",
              }}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.familyName}, {s.givenName}
                </option>
              ))}
            </select>
            <p
              className="mt-2 text-[11px]"
              style={{ color: "var(--shell-muted)" }}
            >
              The thread opens with the student&rsquo;s full IEP team in
              the audience — the case manager is always included.
            </p>

            <div
              className="mt-6 flex items-center justify-end border-t pt-5"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <button
                type="submit"
                className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
                style={{ background: "var(--shell-accent)" }}
              >
                Start the conversation
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}

function EmptyRosterState() {
  return (
    <div
      className="mt-6 rounded-lg border bg-white p-5 text-sm"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      <p className="font-medium">No students on your roster yet.</p>
      <p className="mt-1" style={{ color: "var(--shell-muted)" }}>
        Once a student is enrolled in a section you teach, you can open
        a plan-team conversation about them from here.
      </p>
    </div>
  );
}
