import { GraduationCap, LayoutDashboard, UsersRound } from "lucide-react";
import {
  AppShell,
  type NavSection,
} from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { Avatar } from "../../../components/ui/avatar";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Caseload load-balancer — every case manager in the district as a row,
// with the count of CASE_MANAGES(person → student) edges they hold and
// the count of evaluations they're currently conducting. Admins read it
// to spot anyone running hot before the year does the spotting for them.
//
// Active edges sourced from the rights graph (the legal-floor source of
// truth for assignment); evaluation load sourced from the evaluations
// table via `conductedByPersonId`. No "minutes-per-week" cap here — that
// requires per-student service-minute totals which the services layer
// does not yet expose.

// Minimal local nav. The canonical admin sidebar lives in
// `apps/web/src/lib/admin-nav.ts`; the main thread wires this route into
// that file after merge.
const nav: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "/admin", label: "Back to overview", icon: LayoutDashboard }],
  },
];

// Active evaluation states for caseload load. Eligibility-determined
// drops off — the case manager's clock has stopped on that row.
const ACTIVE_EVAL_STATES = new Set<string>([
  "consent_pending",
  "in_progress",
  "report_drafted",
  "report_finalized",
]);

// Heuristic threshold for the "at risk of being overloaded" indicator.
// 12+ students or 4+ active evaluations puts the row in amber. The
// numbers are first-pass — once the service layer exposes per-student
// service minutes the threshold becomes a real cap.
const STUDENT_LOAD_AMBER = 12;
const STUDENT_LOAD_RED = 18;
const EVAL_LOAD_AMBER = 4;
const EVAL_LOAD_RED = 6;

type LoadTone = "ok" | "amber" | "red";

function studentLoadTone(count: number): LoadTone {
  if (count >= STUDENT_LOAD_RED) return "red";
  if (count >= STUDENT_LOAD_AMBER) return "amber";
  return "ok";
}

function evalLoadTone(count: number): LoadTone {
  if (count >= EVAL_LOAD_RED) return "red";
  if (count >= EVAL_LOAD_AMBER) return "amber";
  return "ok";
}

function overallTone(students: number, evaluations: number): LoadTone {
  const s = studentLoadTone(students);
  const e = evalLoadTone(evaluations);
  if (s === "red" || e === "red") return "red";
  if (s === "amber" || e === "amber") return "amber";
  return "ok";
}

export default async function AdminCaseloadsPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const [edges, evaluations] = await Promise.all([
    services.rights.loadActiveEdges(services.db),
    services.evaluations.list(services.db),
  ]);

  // CASE_MANAGES(person → student) is the canonical assignment edge.
  // Bucket students by case-manager personId.
  const studentsByManager = new Map<string, Set<string>>();
  for (const e of edges) {
    if (
      e.predicate !== "CASE_MANAGES" ||
      e.subjectKind !== "person" ||
      e.objectKind !== "student"
    ) {
      continue;
    }
    const set = studentsByManager.get(e.subjectId) ?? new Set<string>();
    set.add(e.objectId);
    studentsByManager.set(e.subjectId, set);
  }

  // Active evaluation count per `conductedByPersonId`. Eligibility-
  // determined rows drop off — that case is closed.
  const evalsByManager = new Map<string, number>();
  for (const ev of evaluations) {
    if (!ev.conductedByPersonId) continue;
    if (!ACTIVE_EVAL_STATES.has(ev.state)) continue;
    evalsByManager.set(
      ev.conductedByPersonId,
      (evalsByManager.get(ev.conductedByPersonId) ?? 0) + 1,
    );
  }

  // Resolve names for every personId that shows up in either bucket.
  const personIds = Array.from(
    new Set<string>([
      ...studentsByManager.keys(),
      ...evalsByManager.keys(),
    ]),
  );
  const users = personIds.length
    ? await services.directory.listUsersById(services.db, personIds)
    : [];
  const userById = new Map(users.map((u) => [u.id, u]));

  type Row = {
    personId: string;
    name: string;
    email: string;
    students: number;
    evaluations: number;
    tone: LoadTone;
  };

  const rows: Row[] = personIds
    .map((id) => {
      const user = userById.get(id);
      const name = user
        ? `${user.givenName} ${user.familyName}`.trim()
        : id.slice(0, 8);
      const students = studentsByManager.get(id)?.size ?? 0;
      const evals = evalsByManager.get(id) ?? 0;
      return {
        personId: id,
        name,
        email: user?.email ?? "",
        students,
        evaluations: evals,
        tone: overallTone(students, evals),
      };
    })
    .sort((a, b) => {
      // Heaviest first — admins want to see the at-risk rows immediately.
      if (b.students !== a.students) return b.students - a.students;
      if (b.evaluations !== a.evaluations) return b.evaluations - a.evaluations;
      return a.name.localeCompare(b.name);
    });

  const overloadedCount = rows.filter((r) => r.tone !== "ok").length;
  const totalStudents = rows.reduce((acc, r) => acc + r.students, 0);
  const totalActiveEvals = rows.reduce((acc, r) => acc + r.evaluations, 0);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Caseloads"
        title="Balance the load before the year does it for you."
        description="Each case manager's active assignments alongside the evaluations they're conducting. Heaviest rows surface first."
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-6">
        <SummaryStrip
          managerCount={rows.length}
          totalStudents={totalStudents}
          totalActiveEvals={totalActiveEvals}
          overloadedCount={overloadedCount}
        />
        <CaseloadList rows={rows} />
        <SourceDisclosure />
      </div>
    </AppShell>
  );
}

function SummaryStrip({
  managerCount,
  totalStudents,
  totalActiveEvals,
  overloadedCount,
}: {
  managerCount: number;
  totalStudents: number;
  totalActiveEvals: number;
  overloadedCount: number;
}) {
  const cells = [
    {
      label: "Case managers",
      value: managerCount,
      sub: "Have at least one active assignment or evaluation.",
    },
    {
      label: "Students assigned",
      value: totalStudents,
      sub: "Active CASE_MANAGES edges, district-wide.",
    },
    {
      label: "Active evaluations",
      value: totalActiveEvals,
      sub: "Pre-eligibility, attributed to a case manager.",
    },
    {
      label: "Running hot",
      value: overloadedCount,
      sub: "At or above the soft threshold on either axis.",
      warn: overloadedCount > 0,
    },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {cells.map((c) => (
        <article
          key={c.label}
          className="rounded-lg border bg-white p-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {c.label}
          </div>
          <div
            className="mt-2 font-mono text-2xl tabular-nums tracking-tight"
            style={{ color: c.warn ? "#8a342a" : "var(--shell-ink)" }}
          >
            {c.value}
          </div>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {c.sub}
          </p>
        </article>
      ))}
    </section>
  );
}

interface CaseloadRow {
  personId: string;
  name: string;
  email: string;
  students: number;
  evaluations: number;
  tone: LoadTone;
}

function CaseloadList({ rows }: { rows: CaseloadRow[] }) {
  if (rows.length === 0) {
    return (
      <section
        className="mt-6 rounded-lg border border-dashed bg-white px-5 py-8 text-center text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        No active case-manager assignments in the rights graph yet.
      </section>
    );
  }
  return (
    <section className="mt-6 space-y-3">
      {rows.map((r) => (
        <CaseloadCard key={r.personId} row={r} />
      ))}
    </section>
  );
}

function CaseloadCard({ row }: { row: CaseloadRow }) {
  return (
    <article
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={row.name} />
          <div className="min-w-0">
            <div
              className="truncate text-[15px] font-medium"
              style={{ color: "var(--shell-ink)" }}
            >
              {row.name}
            </div>
            <div
              className="truncate text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              {row.email || "Case manager"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <LoadBadge
            icon={<UsersRound size={11} strokeWidth={1.75} />}
            label="Students"
            value={row.students}
            tone={studentLoadTone(row.students)}
          />
          <LoadBadge
            icon={<GraduationCap size={11} strokeWidth={1.75} />}
            label="Active evals"
            value={row.evaluations}
            tone={evalLoadTone(row.evaluations)}
          />
          <OverallChip tone={row.tone} />
        </div>
      </header>
    </article>
  );
}

function LoadBadge({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: LoadTone;
}) {
  const palette = paletteFor(tone);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs"
      style={{ background: palette.bg, color: palette.fg }}
    >
      <span aria-hidden style={{ color: palette.fg }}>
        {icon}
      </span>
      <span
        className="font-medium uppercase tracking-[0.06em]"
        style={{ fontSize: 10 }}
      >
        {label}
      </span>
      <span className="font-mono tabular-nums">{value}</span>
    </span>
  );
}

function OverallChip({ tone }: { tone: LoadTone }) {
  if (tone === "ok") {
    return (
      <span
        className="hidden md:inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
        style={{ background: "#eaf7f0", color: "#1f6b3a" }}
      >
        In range
      </span>
    );
  }
  if (tone === "amber") {
    return (
      <span
        className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
        style={{ background: "#fbf3e0", color: "#7a5a17" }}
      >
        Watch
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
      style={{ background: "#fbe7e7", color: "#a13434" }}
    >
      At risk
    </span>
  );
}

function paletteFor(tone: LoadTone): { bg: string; fg: string } {
  switch (tone) {
    case "red":
      return { bg: "#fbe7e7", fg: "#a13434" };
    case "amber":
      return { bg: "#fbf3e0", fg: "#7a5a17" };
    default:
      return { bg: "#eef0fb", fg: "var(--shell-accent)" };
  }
}

function SourceDisclosure() {
  return (
    <section
      className="mt-8 rounded-lg border p-4"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "var(--shell-canvas)",
      }}
    >
      <h4
        className="text-[11px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Where these counts come from
      </h4>
      <ul
        className="mt-2 space-y-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        <li>
          <strong>Students per case manager</strong> — active
          CASE_MANAGES(person → student) edges in the rights graph.
        </li>
        <li>
          <strong>Active evaluations</strong> — evaluations attributed via
          `conducted_by_person_id`, excluding rows in
          `eligibility_determined`.
        </li>
        <li>
          <strong>Threshold tones</strong> — first-pass heuristic (Watch at
          12 students or 4 active evals, At risk at 18 / 6). Replace with a
          real per-student service-minute cap once that signal is exposed.
        </li>
      </ul>
      {/* TODO: wire per-student weekly service minutes when @iep/services
          exposes a per-case-manager service-minute aggregator. */}
    </section>
  );
}
