import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { SectionHeader } from "../../../components/ui/section-header";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";
import { specialistNav as nav } from "../../../lib/specialist-nav";

// OBL-006 / 34 CFR §300.305 — Review of Existing Evaluation Data.
// Before adding or refusing assessments, the team must REED. This view
// is the specialist's "where does a REED stand" board across every
// in-flight evaluation in their scope. Three buckets surface the
// procedural state: no REED on file, REED captured but assessments
// pending, REED captured + assessments underway.

export default async function ReedQueuePage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["specialist", "administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const [students, evaluations] = await Promise.all([
    studentIds.length
      ? services.students.listStudentsById(services.db, studentIds)
      : Promise.resolve([]),
    studentIds.length
      ? services.evaluations.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
  ]);

  const studentById = new Map(students.map((s) => [s.id, s]));

  // Pre-finalized evaluations only: REED before assessment is the
  // operative window. Finalized + eligibility-determined drop off.
  const active = evaluations.filter(
    (e) =>
      e.state !== "report_finalized" && e.state !== "eligibility_determined",
  );

  const evalIds = active.map((e) => e.id);
  const withReed = await services.evaluations.listEvaluationsWithReed(
    services.db,
    evalIds,
  );

  // OBL-006 procedural sequence: REED *before* assessments. We split
  // the "no REED on file" set by eval state so the procedural-violation
  // case (assessments already running, REED missing) surfaces as its
  // own bucket — it needs a different action from the team than "you
  // haven't started yet."
  const buckets = {
    needsReedPreConsent: active.filter(
      (e) => !withReed.has(e.id) && e.state === "consent_pending",
    ),
    needsReedAssessmentsStarted: active.filter(
      (e) =>
        !withReed.has(e.id) &&
        (e.state === "in_progress" || e.state === "report_drafted"),
    ),
    reedThenWait: active.filter(
      (e) => withReed.has(e.id) && e.state === "consent_pending",
    ),
    reedThenWork: active.filter(
      (e) =>
        withReed.has(e.id) &&
        (e.state === "in_progress" || e.state === "report_drafted"),
    ),
  };

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Specialist · Data review queue"
        title="Where each evaluation stands on the data review (REED)."
        description="OBL-006 · 34 CFR §300.305 — review of existing evaluation data first, then assessments. The team can't add or refuse assessments until the data review is on file."
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <BucketSection
          title="Data review missing · assessments already running"
          subtitle="Procedural-sequence violation — assessments were added without a data review on file. Capture the review now so the trail is complete before the report is finalized."
          accent="danger"
          rows={buckets.needsReedAssessmentsStarted}
          studentById={studentById}
          ctaLabel="Capture data review"
        />
        <BucketSection
          title="Data review missing · before consent"
          subtitle="Start here — the team must review existing data before adding assessments."
          accent="warn"
          rows={buckets.needsReedPreConsent}
          studentById={studentById}
          ctaLabel="Capture data review"
        />
        <BucketSection
          title="Data review done · awaiting consent"
          subtitle="Parent consent hasn't been received yet; the 45-school-day clock starts when it does."
          accent="info"
          rows={buckets.reedThenWait}
          studentById={studentById}
          ctaLabel="Open evaluation"
        />
        <BucketSection
          title="Data review done · assessments underway"
          subtitle="The team is gathering data per the data-review decisions."
          accent="info"
          rows={buckets.reedThenWork}
          studentById={studentById}
          ctaLabel="Open evaluation"
        />
        <RegulationDisclosure />
      </div>
    </AppShell>
  );
}

interface EvalRow {
  id: string;
  studentId: string;
  evaluationType: string;
  state: string;
  reportDueAt: string | null;
}

function BucketSection({
  title,
  subtitle,
  accent,
  rows,
  studentById,
  ctaLabel,
}: {
  title: string;
  subtitle: string;
  accent: "warn" | "info" | "danger";
  rows: EvalRow[];
  studentById: Map<string, { givenName: string; familyName: string }>;
  ctaLabel: string;
}) {
  return (
    <section className="mt-6 first:mt-0">
      <SectionHeader
        title={title}
        subtitle={`${rows.length} evaluation${rows.length === 1 ? "" : "s"} · ${subtitle}`}
      />
      {rows.length === 0 ? (
        <EmptyRow label="Nothing in this bucket right now." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {rows.map((r, i) => {
            const student = studentById.get(r.studentId);
            const name = student
              ? `${student.givenName} ${student.familyName}`.trim()
              : "Unknown student";
            return (
              <li
                key={r.id}
                className="flex items-baseline gap-4 px-4 py-3"
                style={{
                  borderTop:
                    i === 0 ? "none" : "1px solid var(--shell-hairline)",
                }}
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/specialist/evaluations/${r.id}`}
                    className="text-sm font-medium hover:underline"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {name}
                  </Link>
                  <div
                    className="mt-0.5 text-[11px] uppercase tracking-[0.06em]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {humanizeType(r.evaluationType)} · state: {r.state.replaceAll("_", " ")}
                  </div>
                </div>
                <Link
                  href={`/specialist/evaluations/${r.id}/reed`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-3 py-1 text-xs font-medium"
                  style={{
                    background:
                      accent === "danger"
                        ? "#fbe7e7"
                        : accent === "warn"
                          ? "#fbf3e0"
                          : "#eef0fb",
                    color:
                      accent === "danger"
                        ? "#a13434"
                        : accent === "warn"
                          ? "#7a5a17"
                          : "var(--shell-accent)",
                  }}
                >
                  {ctaLabel}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function humanizeType(t: string): string {
  switch (t) {
    case "initial_fie":
      return "Initial evaluation";
    case "reevaluation":
      return "Reevaluation";
    case "section_504_evaluation":
      return "§504 evaluation";
    default:
      return t.replaceAll("_", " ");
  }
}

function RegulationDisclosure() {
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
        Why the data review comes first
      </h4>
      <p
        className="mt-2 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        34 CFR §300.305(a)(1) — the plan committee and other qualified
        professionals review existing evaluation data, including
        evaluations and information provided by the parents, current
        classroom-based, local, or state assessments, and observations
        by teachers and related-service providers. On the basis of that
        review (and input from the parent), the committee identifies
        what additional data, if any, are needed. The data-review record
        captures that decision; assessments added without a data review
        triggering them violate the procedural sequence.
      </p>
    </section>
  );
}
