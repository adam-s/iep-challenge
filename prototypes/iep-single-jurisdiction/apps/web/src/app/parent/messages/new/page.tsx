import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FamilyShell } from "../../../../components/shell/family-shell";
import { getServices } from "../../../../lib/composition";
import { parentNav } from "../../../../lib/parent-nav";
import { getCurrentPersona, requirePersonaKind } from "../../../../lib/persona";
import { startParentCmThreadAction } from "./actions";

// Parent-side "Start a new conversation" surface. Until this route
// existed, only an administrator could INITIATE a district
// announcement — every other persona was REPLY-only against threads
// the system materialized for them (PWN delivery, consent decisions,
// meeting prep). A family needed a way to open a note to their child's
// team without waiting for the team to message them first.
//
// The thread kind is always parent_cm_1to1 — the family's primary
// channel to their child's case manager. The audience-resolution
// floor (FERPA + IDEA) lives in
// services.messages.ensureParentCmThread: the helper walks the live
// rights graph for GUARDIAN_OF + CASE_MANAGES edges on the chosen
// student and materializes the audience projection, so "who can read
// this thread" is enforced server-side from the rights graph, not from
// route chrome.
//
// One-student vs. multi-student branching:
//   - one student: render a single submit button (the action picks the
//     only studentId, materializes the thread, redirects into it)
//   - multiple students: render a child-picker form; the user chooses
//     which child the note is about, then the same action runs
//
// Family voice throughout. No DisclosureCard — the underlying ensure
// helper carries the legal gate; this action surface is just routing
// (per messaging-spec the legal-floor citations live on the thread
// detail / disclosure card, not on the compose surface).

const nav = parentNav;

export default async function NewParentMessagePage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  const studentIds = Array.from(scope.studentIds);

  // Zero-student guardian: a guardian persona with no GUARDIAN_OF edge
  // to any student. The audience would be empty and the ensure helper
  // would refuse on the audience materialization. Bounce back to the
  // inbox (which itself renders an empty state in family voice).
  if (studentIds.length === 0) {
    redirect("/parent/messages");
  }

  // Single-student fast-path: a server action triggered immediately
  // would materialize the thread on render — but server components
  // can't dispatch actions on mount, so we still render a one-click
  // form. The "Start the conversation" button bypasses the picker UI.
  const students =
    studentIds.length > 0
      ? await services.students.listStudentsById(services.db, studentIds)
      : [];

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-2xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <Link
          href="/parent/messages"
          className="inline-flex items-center gap-1 text-sm"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeftIcon className="size-3" aria-hidden />
          Back to messages
        </Link>
        <header className="mt-5">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Family portal
          </div>
          <h1
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 28, color: "var(--shell-ink)" }}
          >
            Start a note to your child&rsquo;s team
          </h1>
          <p
            className="mt-2 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Open a new conversation with the case manager. They reply
            within one school day.
          </p>
        </header>

        <form
          action={startParentCmThreadAction}
          className="mt-6 rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {students.length === 1 ? (
            <SingleChildBlock
              studentDisplay={`${students[0].givenName} ${students[0].familyName}`.trim()}
              studentId={students[0].id}
            />
          ) : (
            <MultiChildBlock students={students} />
          )}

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
      </div>
    </FamilyShell>
  );
}

function SingleChildBlock({
  studentDisplay,
  studentId,
}: {
  studentDisplay: string;
  studentId: string;
}) {
  return (
    <div>
      <input type="hidden" name="studentId" value={studentId} />
      <p className="text-sm" style={{ color: "var(--shell-ink)" }}>
        About <span className="font-medium">{studentDisplay}</span>.
      </p>
      <p
        className="mt-2 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        We&rsquo;ll open the conversation. You can type your first
        message on the next screen.
      </p>
    </div>
  );
}

function MultiChildBlock({
  students,
}: {
  students: { id: string; givenName: string; familyName: string }[];
}) {
  return (
    <fieldset>
      <legend
        className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Which child is this about?
      </legend>
      <ul className="space-y-2">
        {students.map((s, i) => {
          const display = `${s.givenName} ${s.familyName}`.trim();
          return (
            <li key={s.id}>
              <label
                className="flex cursor-pointer items-center gap-3 rounded-md border bg-white px-3 py-2.5 text-sm"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <input
                  type="radio"
                  name="studentId"
                  value={s.id}
                  required
                  defaultChecked={i === 0}
                />
                <span style={{ color: "var(--shell-ink)" }}>{display}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

