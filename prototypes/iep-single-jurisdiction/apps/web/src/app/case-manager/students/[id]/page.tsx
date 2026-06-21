import { countAltAssessmentDecisions } from "@iep/domain/alt-assessment";
import { consentStatusPresentation, consentTypeLabel } from "@iep/domain/consent";
import { isAnalysisSpecific } from "@iep/domain/lre";
import type { ARDState } from "@iep/domain/machines";
import { isSaiPlanReady } from "@iep/domain/sai";
import { isAttestationComplete } from "@iep/domain/service-basis";
import { LayoutGrid, Users } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { ScopeRefusal } from "../../../../components/shell/scope-refusal";
import { EmptyRow } from "../../../../components/ui/empty-row";
import { SectionHeader } from "../../../../components/ui/section-header";
import { getServices } from "../../../../lib/composition";
import { formatRelative } from "../../../../lib/messaging-helpers";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";

const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/case-manager", label: "Caseload", icon: LayoutGrid },
    ],
  },
];

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function StudentDetail({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["case_manager", "administrator"]);

  const { id: studentId } = await params;
  const services = await getServices();

  // Visibility gate: case-manager only sees students they case-manage.
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(studentId)) {
    return (
      <ScopeRefusal
        persona={persona}
        services={services}
        studentId={studentId}
        nav={nav}
        attemptedSurface="student detail"
      />
    );
  }

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const latestVersion = await services.ieps.getLatestEffectiveVersionForStudent(
    services.db,
    studentId,
  );

  // Fall back to "first version on file" if there's no effective row.
  const iepRows = await services.ieps.listForStudents(services.db, [studentId]);
  const iepId = iepRows[0]?.iep.id ?? null;
  const versionForReads = latestVersion ?? iepRows[0]?.version;

  // Pre-load meeting + version ids for the audit fan-out below. ARD
  // ceremony events tag (resource_kind="meeting", resource_id=meetingId)
  // and IEP-level events tag (resource_kind="iep_version", id=versionId);
  // a student-only audit query misses both and renders an empty feed
  // even after the team has finalized an ARD or written a goal.
  const versionIds = iepRows.map((r) => r.version.id);
  const districtMeetingsAll = await services.atlas.meetings(services.db, {
    limit: 500,
  });
  const meetingIds = districtMeetingsAll
    .filter((m) => versionIds.includes(m.iepVersionId))
    .map((m) => m.meetingId);

  const [goals, supports, pwns, consents, studentActivity, meetingActivity, versionActivity, altAssessment, serviceBasis, lreEffects, sai] =
    await Promise.all([
      versionForReads
        ? services.ieps.listGoals(services.db, versionForReads.id)
        : Promise.resolve([]),
      versionForReads
        ? services.ieps.listSupports(services.db, versionForReads.id)
        : Promise.resolve([]),
      services.pwns.listForStudent(services.db, studentId),
      services.consents.listForStudents(services.db, [studentId]),
      services.audit.list(services.db, {
        resourceKind: "student",
        resourceId: studentId,
        limit: 20,
      }),
      meetingIds.length === 0
        ? Promise.resolve([])
        : Promise.all(
            meetingIds.map((id) =>
              services.audit.list(services.db, {
                resourceKind: "meeting",
                resourceId: id,
                limit: 20,
              }),
            ),
          ).then((arrs) => arrs.flat()),
      versionIds.length === 0
        ? Promise.resolve([])
        : Promise.all(
            versionIds.map((id) =>
              services.audit.list(services.db, {
                resourceKind: "iep_version",
                resourceId: id,
                limit: 20,
              }),
            ),
          ).then((arrs) => arrs.flat()),
      iepId
        ? services.altAssessment.getForIep(services.db, iepId)
        : Promise.resolve(undefined),
      iepId
        ? services.serviceBasis.getForIep(services.db, iepId)
        : Promise.resolve(undefined),
      iepId
        ? services.lreHarmfulEffects.getForIep(services.db, iepId)
        : Promise.resolve(undefined),
      iepId
        ? services.saiPlan.getForIep(services.db, iepId)
        : Promise.resolve(undefined),
    ]);

  // Merge the three audit streams, sort newest-first, cap at 20. The
  // merge is necessary because each resource_kind query is bounded
  // separately; without sort+slice the activity row would over-show
  // older events from one bucket and miss newer ones from another.
  const activity = [...studentActivity, ...meetingActivity, ...versionActivity]
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
    .slice(0, 20);

  const altCounts = countAltAssessmentDecisions(altAssessment ?? null);
  const planLinkStatus = {
    altAssessment: altCounts.recorded === 5 && altCounts.unjustifiedAlternate === 0
      ? "complete" as const
      : altCounts.recorded > 0
        ? "partial" as const
        : "empty" as const,
    serviceBasis: isAttestationComplete(serviceBasis ?? null) ? "complete" as const : serviceBasis ? "partial" as const : "empty" as const,
    lre: isAnalysisSpecific(lreEffects ?? null) ? "complete" as const : lreEffects ? "partial" as const : "empty" as const,
    sai: isSaiPlanReady(sai ?? null) ? "complete" as const : sai ? "partial" as const : "empty" as const,
  };

  const ardState = versionForReads
    ? (services.ard.machine.getState(
        versionForReads.currentSnapshot,
      ) as ARDState)
    : null;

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
  const actorById = new Map(
    actors.map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
  );

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Case manager · Student"
        title={`${student.givenName} ${student.familyName}`}
        description={`Grade ${student.grade ?? "—"} · ${versionForReads ? "Active plan on file." : "No plan on file yet."}`}
        actions={
          <BackLink href="/case-manager">
            <Users size={13} strokeWidth={1.75} />
            Back to caseload
          </BackLink>
        }
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <PlanCard
          ardState={ardState}
          versionNumber={versionForReads?.versionNumber}
          effectiveAt={versionForReads?.effectiveAt ?? null}
        />
        <PlanLinks studentId={studentId} status={planLinkStatus} />
        <Goals goals={goals} studentId={studentId} />
        <Supports supports={supports} />
        <Pwns pwns={pwns} studentId={studentId} />
        <Consents consents={consents} />
        <Activity items={activity} actorById={actorById} />
      </div>
    </AppShell>
  );
}

function PlanCard({
  ardState,
  versionNumber,
  effectiveAt,
}: {
  ardState: ARDState | null;
  versionNumber?: number;
  effectiveAt: Date | null;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Plan
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <div className="flex items-baseline gap-2">
          <span
            className="text-xs uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Meeting state
          </span>
          {ardState ? <ArdStateBadge state={ardState} /> : (
            <span className="text-sm" style={{ color: "var(--shell-muted)" }}>
              none
            </span>
          )}
        </div>
        <div className="flex items-baseline gap-2">
          <span
            className="text-xs uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Version
          </span>
          <span
            className="font-mono text-sm tabular-nums"
            style={{ color: "var(--shell-ink)" }}
          >
            {versionNumber ?? "—"}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span
            className="text-xs uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Effective
          </span>
          <span
            className="font-mono text-sm tabular-nums"
            style={{ color: "var(--shell-ink)" }}
          >
            {effectiveAt ? effectiveAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "not yet"}
          </span>
        </div>
      </div>
    </section>
  );
}

type PlanLinkStatus = "complete" | "partial" | "empty";

function PlanLinks({
  studentId,
  status,
}: {
  studentId: string;
  status: {
    altAssessment: PlanLinkStatus;
    serviceBasis: PlanLinkStatus;
    lre: PlanLinkStatus;
    sai: PlanLinkStatus;
  };
}) {
  // Per-chip status badge so Casey reads the OBL-coverage at a glance
  // before clicking in. Driven by the same domain predicates that gate
  // the per-surface counts strip; one source of truth.
  return (
    <nav
      className="mt-4 flex flex-wrap items-center gap-2"
      aria-label="Plan documents"
    >
      <PlanLink
        href={`/case-manager/students/${studentId}/alt-assessment`}
        label="Alternate-assessment justification"
        obl="OBL-029 + OBL-034"
        status={status.altAssessment}
      />
      <PlanLink
        href={`/case-manager/students/${studentId}/service-basis`}
        label="Service-basis attestation"
        obl="OBL-022"
        status={status.serviceBasis}
      />
      <PlanLink
        href={`/case-manager/students/${studentId}/lre-harmful-effects`}
        label="LRE harmful-effects analysis"
        obl="OBL-027"
        status={status.lre}
      />
      <PlanLink
        href={`/case-manager/students/${studentId}/sai`}
        label="Supplemental Accelerated Instruction"
        obl="OBL-032 · HB 4545"
        status={status.sai}
      />
      <a
        href={`/case-manager/students/${studentId}/progress-reports`}
        className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs font-medium"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-accent)",
        }}
      >
        Progress reports
        <span
          className="text-[10px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          OBL-009
        </span>
      </a>
      <a
        href={`/case-manager/students/${studentId}/amendments`}
        className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs font-medium"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-accent)",
        }}
      >
        Amend without meeting
        <span
          className="text-[10px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          OBL-020
        </span>
      </a>
      <a
        href={`/case-manager/students/${studentId}/transfer-of-rights`}
        className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs font-medium"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-accent)",
        }}
      >
        Transfer-of-rights notice
        <span
          className="text-[10px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          OBL-018
        </span>
      </a>
    </nav>
  );
}

function PlanLink({
  href,
  label,
  obl,
  status,
}: {
  href: string;
  label: string;
  obl: string;
  status: PlanLinkStatus;
}) {
  const palette = (() => {
    switch (status) {
      case "complete":
        return { bg: "#eaf7f0", fg: "#1f6b3a", label: "✓ saved" };
      case "partial":
        return { bg: "#fbf3e0", fg: "#7a5a17", label: "drafting" };
      default:
        return { bg: "#f0f0f3", fg: "var(--shell-muted)" as string, label: "not started" };
    }
  })();
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs font-medium"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-accent)",
      }}
    >
      {label}
      <span
        className="text-[10px] uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {obl}
      </span>
      <span
        className="rounded-md px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.06em]"
        style={{ background: palette.bg, color: palette.fg }}
      >
        {palette.label}
      </span>
    </a>
  );
}

interface GoalRow {
  id: string;
  domain: string;
  statement: string;
  baseline: string | null;
  target: string | null;
  measurementMethod: string | null;
}

function Goals({
  goals,
  studentId,
}: {
  goals: GoalRow[];
  studentId: string;
}) {
  return (
    <section className="mt-9">
      <header className="mb-3 flex items-baseline justify-between gap-4">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 18, color: "var(--shell-ink)" }}
        >
          Goals
        </h2>
        <div className="flex items-baseline gap-3">
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {goals.length} on the plan
          </p>
          <a
            href={`/case-manager/students/${studentId}/goals/new`}
            className="text-xs font-medium"
            style={{ color: "var(--shell-accent)" }}
          >
            + New goal
          </a>
        </div>
      </header>
      {goals.length === 0 ? (
        <EmptyRow label="No goals on file for this plan." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {goals.map((g) => (
            <li
              key={g.id}
              className="rounded-lg border bg-white p-4"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div
                  className="text-[10px] font-medium uppercase tracking-[0.14em]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {g.domain}
                </div>
                <a
                  href={`/case-manager/students/${studentId}/goals/${g.id}/edit`}
                  className="text-[11px] font-medium"
                  style={{ color: "var(--shell-accent)" }}
                >
                  Edit
                </a>
              </div>
              <p
                className="mt-1 text-sm leading-relaxed"
                style={{ color: "var(--shell-ink)" }}
              >
                {g.statement}
              </p>
              {(g.baseline || g.target) && (
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t pt-3" style={{ borderColor: "var(--shell-hairline)" }}>
                  <dt
                    className="text-[10px] uppercase tracking-[0.06em]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    Baseline
                  </dt>
                  <dt
                    className="text-[10px] uppercase tracking-[0.06em]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    Target
                  </dt>
                  <dd
                    className="text-xs"
                    style={{ color: g.baseline ? "var(--shell-ink)" : "#a13434" }}
                  >
                    {g.baseline ?? "missing"}
                  </dd>
                  <dd
                    className="text-xs"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {g.target ?? "—"}
                  </dd>
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface SupportRow {
  id: string;
  supportType: string;
  description: string;
  frequency: string | null;
}

function Supports({ supports }: { supports: SupportRow[] }) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Supports"
        subtitle={`${supports.length} on the plan`}
      />
      {supports.length === 0 ? (
        <EmptyRow label="No supports on file for this plan." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {supports.map((s, i) => (
            <li
              key={s.id}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                className="w-28 shrink-0 text-[11px] uppercase tracking-[0.06em]"
                style={{ color: "var(--shell-muted)" }}
              >
                {s.supportType.replaceAll("_", " ")}
              </span>
              <div className="min-w-0 flex-1 text-sm" style={{ color: "var(--shell-ink)" }}>
                {s.description}
              </div>
              {s.frequency ? (
                <span className="shrink-0 text-xs" style={{ color: "var(--shell-muted)" }}>
                  {s.frequency}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface PwnRow {
  id: string;
  status: string;
  triggerEvent: string;
  deliveredAt: Date | null;
  acknowledgedAt: Date | null;
}

function Pwns({ pwns, studentId }: { pwns: PwnRow[]; studentId: string }) {
  return (
    <section className="mt-9">
      <header className="mb-3 flex items-baseline justify-between gap-4">
        <div>
          <h2
            className="font-semibold tracking-tight"
            style={{ fontSize: 18, color: "var(--shell-ink)" }}
          >
            Prior written notices
          </h2>
          <p className="mt-1 text-xs" style={{ color: "var(--shell-muted)" }}>
            {pwns.length} on this student
          </p>
        </div>
        <a
          href={`/case-manager/students/${studentId}/pwns/new`}
          className="text-xs font-medium"
          style={{ color: "var(--shell-accent)" }}
        >
          + Draft a notice
        </a>
      </header>
      {pwns.length === 0 ? (
        <EmptyRow label="No prior written notices on file." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {pwns.map((p, i) => (
            <li
              key={p.id}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <span
                className="w-32 shrink-0 text-sm font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {p.triggerEvent.replaceAll("_", " ")}
              </span>
              <div className="min-w-0 flex-1 text-xs" style={{ color: "var(--shell-muted)" }}>
                {p.deliveredAt
                  ? `Delivered ${p.deliveredAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                  : "Drafted; not yet delivered"}
                {p.acknowledgedAt
                  ? ` · Acknowledged ${p.acknowledgedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                  : ""}
              </div>
              <PwnStatusBadge status={p.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface ConsentRow {
  id: string;
  consentType: string;
  status: string;
  requestedAt: Date | null;
}

function Consents({ consents }: { consents: ConsentRow[] }) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Consents"
        subtitle={`${consents.length} on this student`}
      />
      {consents.length === 0 ? (
        <EmptyRow label="No consent records on file." />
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
                className="w-40 shrink-0 text-sm"
                style={{ color: "var(--shell-ink)" }}
              >
                {consentTypeLabel(c.consentType)}
              </span>
              <div className="min-w-0 flex-1 text-xs" style={{ color: "var(--shell-muted)" }}>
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

function Activity({
  items,
  actorById,
}: {
  items: {
    id: string;
    action: string;
    occurredAt: Date;
    actorPersonId: string | null;
  }[];
  actorById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Activity"
        subtitle={`${items.length} entries on this student`}
      />
      {items.length === 0 ? (
        <EmptyRow label="No activity recorded on this student yet." />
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
              <div className="min-w-0 flex-1 text-sm" style={{ color: "var(--shell-ink)" }}>
                {prettyAction(a.action)}
              </div>
              <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
                {a.actorPersonId
                  ? (actorById.get(a.actorPersonId) ?? "Unknown")
                  : "system"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
      }}
    >
      {children}
    </a>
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

function PwnStatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; color: string; label: string }> = {
    drafted: { bg: "#f0f0f3", color: "var(--shell-muted)", label: "Drafted" },
    delivered: {
      bg: "#eef0fb",
      color: "var(--shell-accent)",
      label: "Delivered",
    },
    acknowledged: {
      bg: "#eaf7f0",
      color: "#1f6b3a",
      label: "Acknowledged",
    },
    unacknowledged_after_window: {
      bg: "#fbe7e7",
      color: "#a13434",
      label: "Window passed",
    },
  };
  const c = colors[status] ?? colors.drafted;
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: c.bg, color: c.color }}
    >
      {c.label}
    </span>
  );
}

// Palette delegated to @iep/domain/consent CONSENT_STATUS_PRESENTATION
// so the drift test catches missing enum values (e.g.,
// nonresponse_after_reasonable_effort previously fell through to the
// "Requested" default — a silent UI bug for the §300.300(b)(2) case).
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

async function firstVersionForStudent(
  services: Awaited<ReturnType<typeof getServices>>,
  studentId: string,
) {
  const rows = await services.ieps.listForStudents(services.db, [studentId]);
  return rows[0]?.version;
}
