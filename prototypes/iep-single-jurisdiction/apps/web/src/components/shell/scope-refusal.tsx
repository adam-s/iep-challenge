import { ShieldAlert, UserSearch } from "lucide-react";
import Link from "next/link";
import type { Services } from "@iep/services";
import type { ActingPersona } from "@iep/domain/rights";
import { AppShell, type NavSection } from "./app-shell";
import { PageHeader } from "./page-header";

// Replaces blanket notFound() on scope-miss in /case-manager/students/[id]/**
// (and any other persona's student-scoped detail surface). The blanket
// 404 told a case manager who'd lost CASE_MANAGES "this URL doesn't
// exist," obscuring whether the student exists at all or the edge was
// revoked. This surface says: "this is the student, here's why you
// can't see them, here's who to ask."
//
// Server component — does its own DB lookups (student name, CASE_MANAGES
// holder name) outside the scope filter so the operator can see them.
//
// Per the audit (Track B Lift 3): one component replaces ~17
// `notFound()` call sites with a usable escalation surface.

interface ScopeRefusalProps {
  persona: ActingPersona;
  services: Services;
  studentId: string;
  nav: NavSection[];
  // What the operator was trying to reach (for breadcrumbs / context).
  attemptedSurface?: string;
}

const PERSONA_EDGE_HINT: Record<string, string> = {
  case_manager: "CASE_MANAGES → student",
  teacher: "TEACHES → section ∩ ENROLLED_IN ← student",
  specialist: "SERVES → student",
  guardian: "PARENT_OF → student",
  administrator: "administrator role (scoped to this district)",
  auditor: "auditor role (read-only, scoped to this district)",
};

export async function ScopeRefusal({
  persona,
  services,
  studentId,
  nav,
  attemptedSurface,
}: ScopeRefusalProps) {
  // Look up the student name independently of scope so we can name them.
  const student = await services.students.getStudent(services.db, studentId);
  const studentLabel = student
    ? `${student.givenName} ${student.familyName}`
    : "this student";

  // Find the current case manager so the operator has an escalation
  // target. Edges aren't persona-filtered here — we want every edge
  // that contributes to this student's team, not just the ones the
  // refused persona can see.
  const allEdges = await services.rights.loadActiveEdges(services.db);
  const caseManagesEdge = allEdges.find(
    (e) =>
      e.predicate === "CASE_MANAGES" &&
      (e.objectId === studentId || e.subjectId === studentId),
  );
  const caseManagerPersonId =
    caseManagesEdge?.objectId === studentId
      ? caseManagesEdge.subjectId
      : caseManagesEdge?.objectId;

  const caseManagerUser = caseManagerPersonId
    ? (
        await services.directory.listUsersById(services.db, [
          caseManagerPersonId,
        ])
      )[0]
    : undefined;
  const caseManagerLabel = caseManagerUser
    ? `${caseManagerUser.givenName} ${caseManagerUser.familyName}`
    : null;

  const edgeHint =
    PERSONA_EDGE_HINT[persona.kind] ?? "a role granting access to this student";

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow={`${persona.kind} · scope`}
        title={`You're not on ${studentLabel}'s team.`}
        description={
          attemptedSurface
            ? `The surface you opened (${attemptedSurface}) is gated to roles with direct access to this student.`
            : "This detail surface is gated to roles with direct access to this student."
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <section
          className="rounded-lg border bg-white p-6"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
              style={{ background: "#fbeeea", color: "#a13434" }}
            >
              <ShieldAlert size={16} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                className="text-sm font-semibold"
                style={{ color: "var(--shell-ink)" }}
              >
                Why this is blocked
              </h2>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--shell-muted)" }}
              >
                Your active persona is{" "}
                <span style={{ color: "var(--shell-ink)" }}>
                  {persona.displayName} ({persona.kind})
                </span>
                . To open this surface, the persona would need:
              </p>
              <p
                className="mt-2 inline-block rounded-md border px-2 py-0.5 font-mono text-xs"
                style={{
                  borderColor: "var(--shell-hairline)",
                  background: "#f6f7fb",
                  color: "var(--shell-ink)",
                }}
              >
                {edgeHint}
              </p>
            </div>
          </div>
        </section>

        <section
          className="mt-6 rounded-lg border bg-white p-6"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
              style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
            >
              <UserSearch size={16} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                className="text-sm font-semibold"
                style={{ color: "var(--shell-ink)" }}
              >
                Who to ask
              </h2>
              {caseManagerLabel ? (
                <>
                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    <span style={{ color: "var(--shell-ink)" }}>
                      {caseManagerLabel}
                    </span>{" "}
                    is the case manager of record for {studentLabel}. Ask
                    them to add you to the team if you need access, or to
                    open the surface on your behalf.
                  </p>
                  {caseManagerUser?.email ? (
                    <p
                      className="mt-2 font-mono text-xs"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {caseManagerUser.email}
                    </p>
                  ) : null}
                </>
              ) : (
                <p
                  className="mt-2 text-sm leading-relaxed"
                  style={{ color: "var(--shell-muted)" }}
                >
                  No case manager is on file for {studentLabel}. Reach
                  out to a district administrator to flag the gap — every
                  IEP requires an active case manager (34 CFR §300.323).
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center text-xs"
            style={{ color: "var(--shell-accent)" }}
          >
            ← back to your landing
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
