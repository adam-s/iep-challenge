import type { SupportObligation } from "@iep/data";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { SectionHeader } from "../../../components/ui/section-header";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";
import { teacherNav as nav } from "../../../lib/teacher-nav";

// Teacher daily-prep digest. One scrollable surface listing every
// student in the teacher's scope with their active plan's accommodations,
// modifications, supplementary aids, and assistive technology — the
// support_obligation rows the teacher must actually implement during
// the school day. Designed for printable use the morning of teaching;
// the persona's caseload page is the live work surface.

export default async function AccommodationsDigestPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["teacher", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const students = studentIds.length
    ? await services.students.listStudentsById(services.db, studentIds)
    : [];

  // For each student: pick the latest effective IEP version, then list
  // its supports. Students with no effective plan still render (so the
  // teacher sees the name) but with an empty-state row.
  const perStudent = await Promise.all(
    students.map(async (s) => {
      const version =
        (await services.ieps.getLatestEffectiveVersionForStudent(
          services.db,
          s.id,
        )) ??
        (await services.ieps.listForStudents(services.db, [s.id]))[0]?.version;
      const supports = version
        ? await services.ieps.listSupports(services.db, version.id)
        : [];
      return { student: s, supports, hasEffective: Boolean(version) };
    }),
  );

  perStudent.sort((a, b) =>
    a.student.familyName === b.student.familyName
      ? a.student.givenName.localeCompare(b.student.givenName)
      : a.student.familyName.localeCompare(b.student.familyName),
  );

  const totalSupports = perStudent.reduce(
    (sum, row) => sum + row.supports.length,
    0,
  );

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Teacher · Daily prep"
        title="What each child needs from you today."
        description={`${perStudent.length} student${perStudent.length === 1 ? "" : "s"} in your section · ${totalSupports} support${totalSupports === 1 ? "" : "s"} on file.`}
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <p
          className="rounded-md border px-3 py-2 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            background: "var(--shell-canvas)",
            color: "var(--shell-muted)",
          }}
        >
          Individuals with Disabilities Education Act (IDEA) §300.323(d):
          the local education agency must ensure that each teacher and
          provider is informed of the specific accommodations,
          modifications, and supports that must be provided. This digest
          is your daily reading copy — the live plan stays on each
          student's detail page.
        </p>

        {perStudent.length === 0 ? (
          <EmptyRow label="No students in your scope yet." />
        ) : (
          <ul className="mt-6 space-y-6">
            {perStudent.map((row) => (
              <li key={row.student.id}>
                <StudentDigestSection
                  studentId={row.student.id}
                  studentName={`${row.student.givenName} ${row.student.familyName}`.trim()}
                  grade={row.student.grade ?? null}
                  hasEffective={row.hasEffective}
                  supports={row.supports}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}

function StudentDigestSection({
  studentId,
  studentName,
  grade,
  hasEffective,
  supports,
}: {
  studentId: string;
  studentName: string;
  grade: string | null;
  hasEffective: boolean;
  supports: SupportObligation[];
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-baseline justify-between gap-3">
        <div>
          <a
            href={`/teacher/students/${studentId}`}
            className="text-base font-semibold tracking-tight hover:underline"
            style={{ color: "var(--shell-ink)" }}
          >
            {studentName}
          </a>
          <div
            className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Grade {grade ?? "—"} · {hasEffective ? "Active plan" : "Plan not yet effective"}
          </div>
        </div>
        <span
          className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{
            background: supports.length > 0 ? "#eef0fb" : "#fbf3e0",
            color: supports.length > 0 ? "var(--shell-accent)" : "#7a5a17",
          }}
        >
          {supports.length} support{supports.length === 1 ? "" : "s"}
        </span>
      </header>

      {supports.length === 0 ? (
        <p
          className="mt-3 text-xs italic"
          style={{ color: "var(--shell-muted)" }}
        >
          No supports recorded on this plan yet.
        </p>
      ) : (
        <SupportsByType supports={supports} />
      )}
    </section>
  );
}

const SUPPORT_TYPE_ORDER: SupportObligation["supportType"][] = [
  "accommodation",
  "modification",
  "supplementary_aid",
  "assistive_technology",
  "support_for_school_personnel",
];

function SupportsByType({ supports }: { supports: SupportObligation[] }) {
  const grouped = new Map<SupportObligation["supportType"], SupportObligation[]>();
  for (const s of supports) {
    const bucket = grouped.get(s.supportType) ?? [];
    bucket.push(s);
    grouped.set(s.supportType, bucket);
  }
  const ordered = SUPPORT_TYPE_ORDER.filter((k) => grouped.has(k));
  // Include any unexpected types at the end so nothing silently drops.
  for (const k of grouped.keys()) {
    if (!ordered.includes(k)) ordered.push(k);
  }
  return (
    <div className="mt-3 space-y-3">
      {ordered.map((kind) => (
        <SupportGroup
          key={kind}
          kind={kind}
          supports={grouped.get(kind) ?? []}
        />
      ))}
    </div>
  );
}

function SupportGroup({
  kind,
  supports,
}: {
  kind: SupportObligation["supportType"];
  supports: SupportObligation[];
}) {
  return (
    <div>
      <SectionHeader
        title={kindLabel(kind)}
        subtitle={`${supports.length} on the plan`}
      />
      <ul
        className="mt-2 overflow-hidden rounded-md border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {supports.map((s, i) => (
          <li
            key={s.id}
            className="flex items-baseline gap-4 px-4 py-3"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <div
              className="min-w-0 flex-1 text-sm"
              style={{ color: "var(--shell-ink)" }}
            >
              {s.description}
            </div>
            <div className="flex shrink-0 items-baseline gap-3">
              {s.frequency ? (
                <span
                  className="text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {s.frequency}
                </span>
              ) : null}
              {s.settingScope ? (
                <span
                  className="text-[11px] uppercase tracking-[0.06em]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {s.settingScope}
                </span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function kindLabel(kind: SupportObligation["supportType"]): string {
  switch (kind) {
    case "accommodation":
      return "Accommodations";
    case "modification":
      return "Modifications";
    case "supplementary_aid":
      return "Supplementary aids";
    case "assistive_technology":
      return "Assistive technology";
    case "support_for_school_personnel":
      return "Supports for personnel";
    default:
      return String(kind).replaceAll("_", " ");
  }
}
