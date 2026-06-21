import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import {
  disciplineStateByStudentFor,
  schoolYearFor,
} from "@iep/domain/discipline";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { SectionHeader } from "../../../components/ui/section-header";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

export default async function CompliancePage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const [missingNotices, summary, allStudents] = await Promise.all([
    services.compliance.listMissingNotices(services.db),
    services.compliance.summarize(services.db),
    services.students.listStudents(services.db, { limit: 500 }),
  ]);

  // Recipient display names for the missing-notices table.
  const recipientIds = Array.from(
    new Set(missingNotices.map((m) => m.recipientId)),
  );
  const recipients = recipientIds.length
    ? await services.directory.listUsersById(services.db, recipientIds)
    : [];
  const recipientById = new Map(
    recipients.map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
  );

  // Discipline cases at IAES placement (the load-bearing cohort
  // compliance wants to watch most closely).
  const allIncidents = allStudents.length
    ? await services.discipline.listIncidentsForStudents(
        services.db,
        allStudents.map((s) => s.id),
      )
    : [];
  const currentSchoolYear = schoolYearFor(
    new Date().toISOString().slice(0, 10),
  );
  const disciplineState = disciplineStateByStudentFor(
    currentSchoolYear,
    allIncidents,
    defaultCalendarRegistry(),
  );
  const studentById = new Map(allStudents.map((s) => [s.id, s]));
  const iaesStudents = Array.from(disciplineState.entries()).filter(
    ([, state]) =>
      state === "iaes_placement" || state === "stay_put_in_iaes",
  );

  const allGreen =
    missingNotices.length === 0 && iaesStudents.length === 0;

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Compliance"
        title="Where the district is leaking obligations."
        description="Read-only. Each row points at a specific obligation that isn't met yet. Click through to the case manager who owns it."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        {allGreen ? (
          <TrustSignal
            count={summary.totalActiveIeps}
            schoolYear={currentSchoolYear}
          />
        ) : null}
        <MissingNotices
          rows={missingNotices}
          recipientById={recipientById}
          studentNameById={
            new Map(allStudents.map((s) => [s.id, `${s.givenName} ${s.familyName}`]))
          }
        />
        <DisciplineWatch
          students={iaesStudents.map(([sid, state]) => {
            const s = studentById.get(sid);
            return {
              id: sid,
              name: s ? `${s.givenName} ${s.familyName}` : sid.slice(0, 8),
              state,
            };
          })}
          schoolYear={currentSchoolYear}
        />
      </div>
    </AppShell>
  );
}

function TrustSignal({
  count,
  schoolYear,
}: {
  count: number;
  schoolYear: string;
}) {
  return (
    <section
      className="mb-9 flex items-center gap-4 rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <span
        aria-hidden
        className="inline-flex h-10 w-10 items-center justify-center rounded-full"
        style={{ background: "#eaf7f0", color: "#1f6b3a" }}
      >
        <CheckCircle2 size={18} strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <div
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          All clear — every obligation we track is met.
        </div>
        <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
          {count} active plan{count === 1 ? "" : "s"} in scope ·{" "}
          {schoolYear} school year.
        </p>
      </div>
    </section>
  );
}

interface MissingNoticeRow {
  iepVersionId: string;
  studentId: string;
  studentName: string;
  recipientId: string;
  responsibilityRef: string | null;
}

function MissingNotices({
  rows,
  recipientById,
  studentNameById,
}: {
  rows: MissingNoticeRow[];
  recipientById: Map<string, string>;
  studentNameById: Map<string, string>;
}) {
  return (
    <section className="mb-9">
      <SectionHeader
        title="Missing acknowledgments"
        subtitle={
          rows.length === 0
            ? "No outstanding implementer notices."
            : `${rows.length} ${rows.length === 1 ? "row" : "rows"} · MUST_BE_INFORMED_OF edges without an acknowledged notice`
        }
      />
      {rows.length === 0 ? (
        <CalmRow>
          Every implementer with a notice obligation has acknowledged. No
          rows surface here.
        </CalmRow>
      ) : (
        <div
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="grid grid-cols-[1fr_1fr_2fr_auto] gap-3 border-b px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{
              borderColor: "var(--shell-hairline)",
              background: "#fbfbfc",
              color: "var(--shell-muted)",
            }}
          >
            <span>Student</span>
            <span>Recipient</span>
            <span>Responsibility</span>
            <span className="text-right">Status</span>
          </div>
          <ul>
            {rows.map((r, i) => (
              <li
                key={`${r.iepVersionId}-${r.recipientId}`}
                style={{
                  borderTop:
                    i === 0 ? "none" : "1px solid var(--shell-hairline)",
                }}
              >
                <a
                  href={`/case-manager/students/${r.studentId}`}
                  className="grid grid-cols-[1fr_1fr_2fr_auto] gap-3 px-4 py-3 hover:bg-[#f6f7fb]"
                >
                  <span
                    className="text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {studentNameById.get(r.studentId) ?? r.studentName}
                  </span>
                  <span className="text-sm" style={{ color: "var(--shell-ink)" }}>
                    {recipientById.get(r.recipientId) ?? "Unknown"}
                  </span>
                  <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
                    {r.responsibilityRef ?? "—"}
                  </span>
                  <span className="justify-self-end">
                    <span
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
                      style={{ background: "#fbf3e0", color: "#7a5a17" }}
                    >
                      <AlertTriangle size={10} strokeWidth={2.25} />
                      Outstanding
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function DisciplineWatch({
  students,
  schoolYear,
}: {
  students: { id: string; name: string; state: string }[];
  schoolYear: string;
}) {
  return (
    <section className="mb-9">
      <SectionHeader
        title="Interim alternative setting watch"
        subtitle={
          students.length === 0
            ? `No students in an interim alternative educational setting (IAES) this school year`
            : `${students.length} ${students.length === 1 ? "student" : "students"} · ${schoolYear}`
        }
      />
      {students.length === 0 ? (
        <CalmRow>
          No interim alternative educational setting placements active.
        </CalmRow>
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {students.map((s, i) => (
            <li
              key={s.id}
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <a
                href={`/admin/discipline/students/${s.id}`}
                className="flex items-baseline gap-4 px-4 py-3 hover:bg-[#f6f7fb]"
              >
                <span
                  className="text-sm font-medium"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {s.name}
                </span>
                <span className="ml-auto text-[11px] uppercase tracking-[0.06em]" style={{ color: "#7a5a17" }}>
                  {s.state.replaceAll("_", " ")}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CalmRow({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-5 text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      {children}
    </div>
  );
}

