import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { caseManagerNav } from "../../../../lib/case-manager-nav";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona, requirePersonaKind } from "../../../../lib/persona";
import { startCaseManagerThreadAction } from "./actions";

// Case-manager "Start a new conversation" surface. Until this route
// existed, only an administrator could INITIATE a new thread — every
// other persona was REPLY-only.
//
// The CM has two flavors of thread to start:
//   - Parents only — 1:1 channel between the CM and the child's
//     guardians (parent_cm_1to1)
//   - Plan team — the multi-party thread for the child's IEP team
//     (plan_team), pinned to the latest effective IEP version
//
// Both flavors go through the same form. The audience-resolution floor
// (who can read the thread) lives in
// services.messages.ensureParentCmThread / ensurePlanTeamThread; this
// route is just the routing layer.

const nav = caseManagerNav;

export default async function NewCaseManagerThreadPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  const studentIds = Array.from(scope.studentIds);
  const students =
    studentIds.length > 0
      ? await services.students.listStudentsById(services.db, studentIds)
      : [];
  // Sort by family name then given name so the dropdown reads in the
  // same order the caseload table renders.
  students.sort((a, b) => {
    const fa = a.familyName.localeCompare(b.familyName);
    if (fa !== 0) return fa;
    return a.givenName.localeCompare(b.givenName);
  });

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Messages"
        title="Start a new conversation"
        description="Open a thread with a student's guardians, or with their plan team."
      />
      <div
        className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <Link
          href="/case-manager/messages"
          className="inline-flex items-center gap-1 text-sm"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeftIcon className="size-3" aria-hidden />
          Back to inbox
        </Link>

        {students.length === 0 ? (
          <EmptyCaseloadState />
        ) : (
          <form
            action={startCaseManagerThreadAction}
            className="mt-6 rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <FieldLabel htmlFor="studentId">Student</FieldLabel>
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

            <div className="mt-5">
              <FieldLabel as="legend">Conversation type</FieldLabel>
              <fieldset className="mt-1.5 space-y-2">
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-md border bg-white px-3 py-2.5 text-sm"
                  style={{ borderColor: "var(--shell-hairline)" }}
                >
                  <input
                    type="radio"
                    name="threadFlavor"
                    value="parent_cm_1to1"
                    defaultChecked
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <div
                      className="font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      Parents only
                    </div>
                    <div
                      className="mt-0.5 text-[11px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      1:1 between you and the student&rsquo;s guardians.
                    </div>
                  </div>
                </label>
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-md border bg-white px-3 py-2.5 text-sm"
                  style={{ borderColor: "var(--shell-hairline)" }}
                >
                  <input
                    type="radio"
                    name="threadFlavor"
                    value="plan_team"
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <div
                      className="font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      Plan team
                    </div>
                    <div
                      className="mt-0.5 text-[11px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      Everyone on the student&rsquo;s active IEP team —
                      teachers, specialists, guardians, providers.
                    </div>
                  </div>
                </label>
              </fieldset>
            </div>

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

function FieldLabel({
  children,
  htmlFor,
  as = "label",
}: {
  children: React.ReactNode;
  htmlFor?: string;
  as?: "label" | "legend";
}) {
  const Tag = as;
  return (
    <Tag
      htmlFor={htmlFor}
      className="text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ color: "var(--shell-muted)" }}
    >
      {children}
    </Tag>
  );
}

function EmptyCaseloadState() {
  return (
    <div
      className="mt-6 rounded-lg border bg-white p-5 text-sm"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      <p className="font-medium">No caseload yet.</p>
      <p className="mt-1" style={{ color: "var(--shell-muted)" }}>
        Once a student is assigned to you, you&rsquo;ll be able to open
        a conversation about them from here.
      </p>
    </div>
  );
}
