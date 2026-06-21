import { consentStatusPresentation, consentTypeLabel } from "@iep/domain/consent";
import type { ARDState } from "@iep/domain/machines";
import { Mail, ShieldCheck, UserCog, Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { EmptyRow } from "../../../../components/ui/empty-row";
import { SectionHeader } from "../../../../components/ui/section-header";
import { adminNav } from "../../../../lib/admin-nav";
import { getServices } from "../../../../lib/composition";
import { formatRelative } from "../../../../lib/messaging-helpers";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";

// Admin family record. The "family" is a derived view: the canonical
// store is the rights graph — there's no families table. The route's
// [id] is the guardian's person id, and the page composes
//
//   guardian person                  ← directory.listUsersById
//   GUARDIAN_OF edges → studentIds   ← rights.loadActiveEdges (filtered)
//   student rows + latest IEP        ← students.listStudentsById + ieps.listForStudents
//   case manager per student         ← CASE_MANAGES edge (person → student)
//   consents across all children     ← consents.listForStudents
//   communication / activity log     ← audit.list per student, merged
//
// Read-only at this cycle. The prototype's "Edit permissions" button
// is left off until role-grant authoring exists for the admin shell.

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface LinkedChild {
  studentId: string;
  name: string;
  grade: string | null;
  iepVersionNumber: number | null;
  ardState: ARDState | null;
  caseManagerName: string | null;
}

export default async function FamilyDetail({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const { id: guardianId } = await params;
  const services = await getServices();

  const guardians = await services.directory.listUsersById(services.db, [
    guardianId,
  ]);
  const guardian = guardians[0];
  if (!guardian) notFound();

  const edges = await services.rights.loadActiveEdges(services.db);

  // GUARDIAN_OF: subject=person (guardian), object=student.
  const studentIds = Array.from(
    new Set(
      edges
        .filter(
          (e) =>
            e.predicate === "GUARDIAN_OF" &&
            e.subjectKind === "person" &&
            e.subjectId === guardianId &&
            e.objectKind === "student",
        )
        .map((e) => e.objectId),
    ),
  );

  // No GUARDIAN_OF edges means we can't render a "family record" — this
  // is a person without dependent children on the graph. Treat as 404
  // rather than rendering an empty shell that misleads.
  if (studentIds.length === 0) notFound();

  const [students, iepRows, consents] = await Promise.all([
    services.students.listStudentsById(services.db, studentIds),
    services.ieps.listForStudents(services.db, studentIds),
    services.consents.listForStudents(services.db, studentIds),
  ]);

  // Pull case managers via CASE_MANAGES (person → student) — one query
  // pass over the already-loaded edge set, then a directory hop for
  // names.
  const caseManagerByStudent = new Map<string, string>();
  for (const e of edges) {
    if (
      e.predicate === "CASE_MANAGES" &&
      e.subjectKind === "person" &&
      e.objectKind === "student" &&
      studentIds.includes(e.objectId)
    ) {
      // First CASE_MANAGES edge wins; a student should have one active
      // case manager at a time. If the graph has overlapping edges, the
      // admin compliance surface flags that elsewhere.
      if (!caseManagerByStudent.has(e.objectId)) {
        caseManagerByStudent.set(e.objectId, e.subjectId);
      }
    }
  }
  const caseManagerIds = Array.from(
    new Set(caseManagerByStudent.values()),
  );
  const caseManagers = caseManagerIds.length
    ? await services.directory.listUsersById(services.db, caseManagerIds)
    : [];
  const caseManagerNameById = new Map(
    caseManagers.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  const iepByStudent = new Map<
    string,
    { versionNumber: number; ardState: ARDState }
  >();
  for (const r of iepRows) {
    iepByStudent.set(r.iep.studentId, {
      versionNumber: r.version.versionNumber,
      ardState: services.ard.machine.getState(
        r.version.currentSnapshot,
      ) as ARDState,
    });
  }

  const linkedChildren: LinkedChild[] = students
    .map((s) => {
      const iep = iepByStudent.get(s.id);
      const cmId = caseManagerByStudent.get(s.id);
      return {
        studentId: s.id,
        name: `${s.givenName} ${s.familyName}`.trim(),
        grade: s.grade ?? null,
        iepVersionNumber: iep?.versionNumber ?? null,
        ardState: iep?.ardState ?? null,
        caseManagerName: cmId
          ? (caseManagerNameById.get(cmId) ?? "Unknown")
          : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  // Activity log: audit events tagged to each student. We merge across
  // the family's children, sort newest-first, and cap. This is the
  // closest stand-in for a "contact log" until the messages service
  // exposes a per-guardian thread view — TODO comment below records
  // the upgrade path.
  const perStudentActivity = await Promise.all(
    studentIds.map((id) =>
      services.audit.list(services.db, {
        resourceKind: "student",
        resourceId: id,
        limit: 20,
      }),
    ),
  );
  const activity = perStudentActivity
    .flat()
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
    .slice(0, 20);
  const studentNameById = new Map(linkedChildren.map((c) => [c.studentId, c.name]));
  const actorIds = Array.from(
    new Set(
      activity
        .map((a) => a.actorPersonId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const actors = actorIds.length
    ? await services.directory.listUsersById(services.db, actorIds)
    : [];
  const actorNameById = new Map(
    actors.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  const guardianName = `${guardian.givenName} ${guardian.familyName}`.trim();
  const consentRequestedCount = consents.filter(
    (c) => c.status === "requested",
  ).length;

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Family record"
        title={guardianName}
        description={`${linkedChildren.length} child${linkedChildren.length === 1 ? "" : "ren"} on file · ${consents.length} consent record${consents.length === 1 ? "" : "s"}${consentRequestedCount > 0 ? ` · ${consentRequestedCount} awaiting decision` : ""}.`}
        actions={
          <BackLink href="/admin">
            <Users size={13} strokeWidth={1.75} />
            Back to admin
          </BackLink>
        }
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <GuardianCard guardian={guardian} />
        <Children linkedChildren={linkedChildren} />
        <Consents
          consents={consents}
          studentNameById={studentNameById}
        />
        <ActivityLog
          items={activity}
          actorNameById={actorNameById}
          studentNameById={studentNameById}
        />
      </div>
    </AppShell>
  );
}

function GuardianCard({
  guardian,
}: {
  guardian: { givenName: string; familyName: string; email: string };
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        <ShieldCheck size={11} strokeWidth={1.75} />
        Guardian
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <div
          className="text-base font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {guardian.givenName} {guardian.familyName}
        </div>
        <span
          className="inline-flex items-center gap-1.5 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <Mail size={12} strokeWidth={1.75} />
          {guardian.email}
        </span>
        {/* TODO: wire phone / preferred-language / notes when directory exposes them on the user schema. */}
      </div>
    </section>
  );
}

function Children({ linkedChildren }: { linkedChildren: LinkedChild[] }) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Children on file"
        subtitle={`${linkedChildren.length} active guardianship link${linkedChildren.length === 1 ? "" : "s"}`}
      />
      {linkedChildren.length === 0 ? (
        <EmptyRow label="No children linked to this guardian." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {linkedChildren.map((c, i) => (
            <li
              key={c.studentId}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-2 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <Link
                href={`/case-manager/students/${c.studentId}`}
                className="text-sm font-medium hover:underline"
                style={{ color: "var(--shell-ink)" }}
              >
                {c.name}
              </Link>
              <span
                className="text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                Grade {c.grade ?? "—"}
              </span>
              <div className="ml-auto flex flex-wrap items-baseline gap-2">
                {c.iepVersionNumber !== null ? (
                  <span
                    className="rounded-md px-2 py-0.5 font-mono text-[11px] tabular-nums"
                    style={{ background: "#eaf7f0", color: "#1f6b3a" }}
                  >
                    IEP v{c.iepVersionNumber}
                  </span>
                ) : (
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{ background: "#f0f0f3", color: "var(--shell-muted)" }}
                  >
                    No IEP
                  </span>
                )}
                {c.ardState ? (
                  <ArdStateBadge state={c.ardState} />
                ) : null}
                <span
                  className="inline-flex items-baseline gap-1 text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  <UserCog size={11} strokeWidth={1.75} />
                  {c.caseManagerName ?? "No case manager"}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface ConsentRow {
  id: string;
  studentId: string;
  consentType: string;
  status: string;
  requestedAt: Date | null;
}

function Consents({
  consents,
  studentNameById,
}: {
  consents: ConsentRow[];
  studentNameById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Consents across the family"
        subtitle={`${consents.length} record${consents.length === 1 ? "" : "s"}`}
      />
      {consents.length === 0 ? (
        <EmptyRow label="No consent records on file for this family." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {consents.map((c, i) => (
            <li
              key={c.id}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                className="w-32 shrink-0 text-sm"
                style={{ color: "var(--shell-ink)" }}
              >
                {studentNameById.get(c.studentId) ?? "Unknown child"}
              </span>
              <span
                className="w-40 shrink-0 text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {consentTypeLabel(c.consentType)}
              </span>
              <div
                className="min-w-0 flex-1 text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {c.requestedAt
                  ? `Requested ${c.requestedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                  : "—"}
              </div>
              <ConsentStatusBadge status={c.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ActivityLog({
  items,
  actorNameById,
  studentNameById,
}: {
  items: {
    id: string;
    action: string;
    occurredAt: Date;
    actorPersonId: string | null;
    resourceId: string | null;
  }[];
  actorNameById: Map<string, string>;
  studentNameById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Recent activity"
        subtitle={`${items.length} entr${items.length === 1 ? "y" : "ies"} across the family`}
      />
      {/* TODO: wire a true contact / communication log when services.messages exposes a per-guardian thread feed. The audit fan-out across the family's students stands in for now — every action with resource_kind="student" surfaces here. */}
      {items.length === 0 ? (
        <EmptyRow label="No activity recorded for this family yet." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {items.map((a, i) => (
            <li
              key={a.id}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                className="w-24 shrink-0 font-mono text-[11px] tabular-nums"
                style={{ color: "var(--shell-muted)" }}
              >
                {formatRelative(a.occurredAt, {
                  includeYesterday: false,
                  dayThreshold: 30,
                })}
              </span>
              <span
                className="w-28 shrink-0 text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {a.resourceId
                  ? (studentNameById.get(a.resourceId) ?? "—")
                  : "—"}
              </span>
              <div
                className="min-w-0 flex-1 text-sm"
                style={{ color: "var(--shell-ink)" }}
              >
                {prettyAction(a.action)}
              </div>
              <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
                {a.actorPersonId
                  ? (actorNameById.get(a.actorPersonId) ?? "Unknown")
                  : "system"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BackLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
      }}
    >
      {children}
    </Link>
  );
}

function ArdStateBadge({ state }: { state: ARDState }) {
  const { label, bg, color } = ardPresentation(state);
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: bg, color }}
    >
      {label}
    </span>
  );
}

function ardPresentation(state: ARDState): {
  label: string;
  bg: string;
  color: string;
} {
  if (state.startsWith("finalized")) {
    return { label: "Finalized", bg: "#eaf7f0", color: "#1f6b3a" };
  }
  switch (state) {
    case "proposed":
      return { label: "Proposed", bg: "#fbf3e0", color: "#7a5a17" };
    case "notice_pending":
      return { label: "Notice pending", bg: "#fbf3e0", color: "#7a5a17" };
    case "in_meeting":
      return { label: "In meeting", bg: "#eef0fb", color: "var(--shell-accent)" };
    case "reconciled":
      return { label: "Reconciled", bg: "#eef0fb", color: "var(--shell-accent)" };
    case "recess_pending":
      return { label: "Recessed", bg: "#f0f0f3", color: "var(--shell-muted)" };
    case "adjourned_recording":
      return { label: "Recording", bg: "#f0f0f3", color: "var(--shell-muted)" };
    case "forced_implementation":
      return { label: "Forced", bg: "#fbe7e7", color: "#a13434" };
    default:
      return { label: state, bg: "#f0f0f3", color: "var(--shell-muted)" };
  }
}

const TONE_PALETTE = {
  ok: { bg: "#eaf7f0", color: "#1f6b3a" },
  warn: { bg: "#fbf3e0", color: "#7a5a17" },
  danger: { bg: "#fbe7e7", color: "#a13434" },
  muted: { bg: "#f0f0f3", color: "var(--shell-muted)" },
} as const;

function ConsentStatusBadge({ status }: { status: string }) {
  const p = consentStatusPresentation(status);
  const c = TONE_PALETTE[p.tone];
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: c.bg, color: c.color }}
    >
      {p.label}
    </span>
  );
}

function prettyAction(action: string): string {
  const [ns, ...rest] = action.split(".");
  const verb = rest.join(".").replaceAll("_", " ");
  const prefix =
    ns.toUpperCase() === ns
      ? ns.toUpperCase()
      : ns[0]?.toUpperCase() + ns.slice(1);
  return `${prefix}: ${verb}`;
}
