import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import {
  DISCIPLINE_PLACEMENT_STATE_LABEL,
  DISCIPLINE_REASON_LABEL,
  disciplineStateByStudentFor,
  schoolYearFor,
} from "@iep/domain/discipline";
import { ArrowLeft, Shield } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../components/shell/page-header";
import { adminNav } from "../../../../../lib/admin-nav";
import { getServices } from "../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../lib/persona";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function DisciplineStudentPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const { id: studentId } = await params;
  const services = await getServices();

  const student = await services.students.getStudent(services.db, studentId);
  if (!student) notFound();

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentSchoolYear = schoolYearFor(todayIso);

  const incidents = await services.discipline.listIncidentsForStudent(
    services.db,
    studentId,
    currentSchoolYear,
  );
  const cumulativeDays = incidents.reduce(
    (n, i) => n + i.durationSchoolDays,
    0,
  );
  const overTenDayThreshold = cumulativeDays > 10;

  const manifestations =
    await services.discipline.listAllManifestationsForStudents(
      services.db,
      [studentId],
    );
  const pending = manifestations.find((m) => m.outcome === "pending");
  const history = manifestations.filter((m) => m.outcome !== "pending");

  const now = new Date();
  const myIaes = await services.discipline.listActiveIaesPlacements(
    services.db,
    [studentId],
    now,
  );

  const myRestraints = await services.discipline.listRecentRestraints(
    services.db,
    [studentId],
    now,
    7,
  );

  const stateMap = disciplineStateByStudentFor(
    currentSchoolYear,
    incidents.map((i) => ({ ...i, studentId: i.studentId, schoolYear: i.schoolYear })),
    defaultCalendarRegistry(),
  );
  const state = stateMap.get(studentId) ?? "regular_placement";

  const nav: NavSection[] = adminNav;

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Discipline detail"
        title={`${student.givenName} ${student.familyName}`}
        description={`${currentSchoolYear} school year · ${cumulativeDays} cumulative removal day${cumulativeDays === 1 ? "" : "s"} · state: ${state.replaceAll("_", " ")}`}
        actions={
          <a
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to district
          </a>
        }
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        {overTenDayThreshold ? (
          <section
            className="rounded-lg border p-5"
            style={{
              borderColor: "rgba(168,68,43,0.32)",
              background: "#fbeeea",
            }}
          >
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "#7a2b18" }}
            >
              <Shield size={11} strokeWidth={1.75} />
              OBL-057 · 10-school-day cumulative threshold crossed
            </div>
            <p
              className="mt-2 text-sm"
              style={{ color: "#7a2b18" }}
            >
              {cumulativeDays} cumulative days of removal in {currentSchoolYear}.
              Per 34 CFR §300.530(b)(d) any further removal constitutes a
              change of placement and requires a manifestation determination.
            </p>
          </section>
        ) : null}

        {pending ? (
          <section
            className="rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-accent)" }}
            >
              <Shield size={11} strokeWidth={1.75} />
              OBL-058 · Pending manifestation determination
            </div>
            <div className="mt-2 flex items-center justify-between gap-4">
              <div>
                <h3
                  className="font-semibold tracking-tight"
                  style={{ fontSize: 15, color: "var(--shell-ink)" }}
                >
                  Decision due {pending.deadlineAt}
                </h3>
                <p
                  className="mt-1 text-sm"
                  style={{ color: "var(--shell-muted)" }}
                >
                  Triggered {pending.placementChangeDecisionAt}. §300.530(e)
                  requires the team to meet within 10 school days.
                </p>
              </div>
              <a
                href={`/admin/discipline/manifestations/${pending.id}/sign`}
                className="rounded-md px-4 py-2 text-sm font-medium"
                style={{ background: "var(--shell-ink)", color: "white" }}
              >
                Sign determination →
              </a>
            </div>
          </section>
        ) : null}

        <section
          className="rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <h3
            className="text-sm font-semibold"
            style={{ color: "var(--shell-ink)" }}
          >
            Incident timeline ({incidents.length})
          </h3>
          {incidents.length === 0 ? (
            <p
              className="mt-2 text-sm"
              style={{ color: "var(--shell-muted)" }}
            >
              No incidents recorded this school year.
            </p>
          ) : (
            <ul className="mt-3 divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
              {incidents
                .slice()
                .sort((a, b) => (a.incidentDate < b.incidentDate ? 1 : -1))
                .map((i) => (
                  <li
                    key={i.id}
                    className="flex items-baseline gap-4 py-2.5 text-sm"
                    style={{ borderColor: "var(--shell-hairline)" }}
                  >
                    <span
                      className="font-mono text-[12px] tabular-nums"
                      style={{ color: "var(--shell-muted)", width: 96 }}
                    >
                      {i.incidentDate}
                    </span>
                    <span style={{ color: "var(--shell-ink)" }}>
                      {i.durationSchoolDays} day
                      {i.durationSchoolDays === 1 ? "" : "s"} ·{" "}
                      {DISCIPLINE_REASON_LABEL[i.reason]}
                    </span>
                    <span
                      className="ml-auto rounded-md px-2 py-0.5 text-[11px]"
                      style={{
                        background: "#eef0fb",
                        color: "var(--shell-accent)",
                      }}
                    >
                      {DISCIPLINE_PLACEMENT_STATE_LABEL[i.placementState]}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>

        {history.length > 0 ? (
          <section
            className="rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <h3
              className="text-sm font-semibold"
              style={{ color: "var(--shell-ink)" }}
            >
              MDR history ({history.length})
            </h3>
            <ul className="mt-3 divide-y">
              {history.map((m) => (
                <li
                  key={m.id}
                  className="flex items-baseline gap-4 py-2.5 text-sm"
                >
                  <span
                    className="font-mono text-[12px] tabular-nums"
                    style={{ color: "var(--shell-muted)", width: 96 }}
                  >
                    {m.heldAt ?? m.deadlineAt}
                  </span>
                  <span style={{ color: "var(--shell-ink)" }}>
                    {m.outcome.replaceAll("_", " ")}
                  </span>
                  <span
                    className="ml-auto text-[11px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    FBA {m.fbaConducted ? "✓" : "—"} · BIP{" "}
                    {m.bipReviewed ? "✓" : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {myIaes.length > 0 ? (
          <section
            className="rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <h3
              className="text-sm font-semibold"
              style={{ color: "var(--shell-ink)" }}
            >
              OBL-059 · Active IAES placements ({myIaes.length})
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {myIaes.map((p) => (
                <li
                  key={p.id}
                  className="flex items-baseline justify-between gap-4"
                >
                  <span style={{ color: "var(--shell-ink)" }}>
                    {p.startDate} → {p.endDate}
                  </span>
                  <span
                    className="text-[11px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    Stay-put: {p.stayPutActive ? "active" : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {myRestraints.length > 0 ? (
          <section
            className="rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <h3
              className="text-sm font-semibold"
              style={{ color: "var(--shell-ink)" }}
            >
              OBL-061 · Restraint events (past 7 days · {myRestraints.length})
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {myRestraints.map((r) => (
                <li
                  key={r.id}
                  className="flex items-baseline justify-between gap-4"
                >
                  <span style={{ color: "var(--shell-ink)" }}>
                    {r.occurredAt.toISOString().slice(0, 16).replace("T", " ")}
                  </span>
                  <span
                    className="text-[11px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    Parent notice:{" "}
                    {r.parentNotifiedAt ? "sent" : "missing"} · TEA fmt:{" "}
                    {r.teaFormatDocumentedAt ? "✓" : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
