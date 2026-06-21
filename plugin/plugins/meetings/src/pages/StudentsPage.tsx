import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import {
  BreakdownRow,
  EmptyState,
  Link,
  ListWorkspace,
  WidgetCard,
  WidgetStatRow,
  type PageRenderContext,
} from "@plugin/ui";
import { getMeetingsStore } from "../store.js";
import { StudentsView } from "../components/StudentsView.js";

/**
 * /students — persona-scoped roster (iter 79b).
 *
 * Iter 21 introduced persona-scoping via the iter-2 access predicates.
 * Iter 64 composed onto ListLayout + PageHeader + StudentsView.
 * Iter 79b lifts the page onto ListWorkspace: title + scope meta land
 * on the chrome title bar; the right rail surfaces a roster-stats
 * widget + grade-distribution breakdown. StudentsView still owns the
 * cards/table toggle in the center pane.
 */
export async function StudentsPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  const store = getMeetingsStore();

  let studentIds: readonly string[] = [];
  let title = "Students";
  let description = "Every student tracked in plugin-meetings";
  let scopedBy: string | null = null;

  if (persona === undefined || persona === null) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "🎓",
          title: "Students",
          meta: <span>Sign in to see your roster.</span>,
        }}
        center={
          <EmptyState
            title="No persona is active"
            description="Pick a persona to see the roster that belongs to that role."
            action={<Link href="/admin/persona">Switch persona →</Link>}
          />
        }
        centerVariant="raw"
      />
    );
  }

  if (persona.kind === "case_manager") {
    studentIds = store.listStudentIdsCaseManagedBy(persona.id);
    title = "Your caseload";
    description = "Students you case-manage";
    scopedBy = "CASE_MANAGES";
  } else if (persona.kind === "family") {
    studentIds = store.listStudentIdsParentedBy(persona.id);
    title = "Your children";
    description = "The students whose IEPs you have a say in";
    scopedBy = "PARENTS";
  } else if (
    persona.kind === "gen_ed_teacher" ||
    persona.kind === "special_ed_teacher" ||
    persona.kind === "related_service_provider"
  ) {
    const taught = store.listStudentIdsTaughtBy(persona.id);
    const managed = store.listStudentIdsCaseManagedBy(persona.id);
    studentIds = Array.from(new Set([...taught, ...managed]));
    title = "Your students";
    description =
      persona.kind === "gen_ed_teacher"
        ? "Children you teach in the gen-ed setting"
        : persona.kind === "special_ed_teacher"
          ? "Children on your sped roster"
          : "Children whose services you provide";
    scopedBy = "TEACHES";
  } else if (persona.kind === "student") {
    const own = store.getStudentIdForStudentPersona(persona.id);
    studentIds = own !== undefined ? [own] : [];
    title = "Your IEP";
    description = "Your own student record";
    scopedBy = "IS_STUDENT";
  } else if (persona.kind === "administrator" || persona.kind === "auditor") {
    studentIds = store.listStudentIds();
    title = "All students";
    description = `Every student tracked in plugin-meetings (${persona.kind} — universal visibility)`;
  } else {
    return (
      <ListWorkspace
        titleBar={{
          icon: "🎓",
          title: "Students",
          meta: (
            <span>
              The students roster for {persona.kind} is on the roadmap.
            </span>
          ),
        }}
        center={
          <EmptyState
            title={`Roster view for ${persona.kind} is on the roadmap`}
            description={
              <>
                You're signed in as <strong>{persona.displayName}</strong>.
                No student-relationship edges are seeded for the{" "}
                <code>{persona.kind}</code> persona yet, so this roster has
                nothing to render. Switch personas to preview a role that
                already has students attached.
              </>
            }
            action={<Link href="/admin/persona">Switch persona →</Link>}
          />
        }
        centerVariant="raw"
      />
    );
  }

  const students = studentIds
    .map((id) => store.getStudent(id))
    .filter((s): s is NonNullable<typeof s> => s !== undefined)
    .sort((a, b) => a.lastName.localeCompare(b.lastName));

  if (students.length === 0) {
    return (
      <ListWorkspace
        titleBar={{
          icon: "🎓",
          title,
          meta: <span>{description}</span>,
        }}
        center={
          <EmptyState
            title={
              scopedBy !== null
                ? "No students linked to you yet"
                : "No students in the system yet"
            }
            description={
              scopedBy !== null ? (
                <>
                  No students are connected to you via the{" "}
                  <code>{scopedBy}</code> relationship. If you expect to see
                  students here, ask your district admin to check the
                  relationship tables. In development, you can hit{" "}
                  <Link href="/api/meetings/seed">/api/meetings/seed</Link> to
                  populate sample data.
                </>
              ) : (
                <>
                  Nothing has been provisioned for this environment yet. In
                  development, hit{" "}
                  <Link href="/api/meetings/seed">/api/meetings/seed</Link>{" "}
                  to populate sample students.
                </>
              )
            }
          />
        }
        centerVariant="raw"
      />
    );
  }

  // Roster widgets: counts + grade distribution
  const gradeCounts = new Map<string, number>();
  const languageCounts = new Map<string, number>();
  let withFie = 0;
  for (const s of students) {
    const g = s.grade ?? "—";
    gradeCounts.set(g, (gradeCounts.get(g) ?? 0) + 1);
    languageCounts.set(s.homeLanguage, (languageCounts.get(s.homeLanguage) ?? 0) + 1);
    if (s.fieCompletedOn !== null) withFie += 1;
  }
  const sortedGrades = [...gradeCounts.keys()].sort((a, b) => {
    if (a === "—") return 1;
    if (b === "—") return -1;
    const na = Number(a);
    const nb = Number(b);
    if (Number.isNaN(na) || Number.isNaN(nb)) return a.localeCompare(b);
    return na - nb;
  });

  return (
    <ListWorkspace
      titleBar={{
        icon: "🎓",
        title,
        meta: (
          <span>
            {students.length} student{students.length === 1 ? "" : "s"} ·{" "}
            {description}
          </span>
        ),
      }}
      center={<StudentsView students={students} />}
      centerVariant="raw"
      right={
        <>
          <WidgetCard title="Roster stats">
            <ul className="flex flex-col gap-2">
              <WidgetStatRow
                label="Students"
                value={String(students.length)}
              />
              <WidgetStatRow
                label="Grades"
                value={String(gradeCounts.size)}
              />
              <WidgetStatRow
                label="Languages"
                value={String(languageCounts.size)}
              />
              <WidgetStatRow
                label="FIE complete"
                value={String(withFie)}
              />
            </ul>
          </WidgetCard>
          <WidgetCard
            title="Grade distribution"
            subtitle={`${sortedGrades.length} grade${sortedGrades.length === 1 ? "" : "s"} represented`}
          >
            <ul className="flex flex-col gap-1.5">
              {sortedGrades.slice(0, 8).map((g) => (
                <BreakdownRow
                  key={g}
                  label={g === "—" ? "No grade" : `Grade ${g}`}
                  count={gradeCounts.get(g) ?? 0}
                  total={students.length}
                />
              ))}
            </ul>
          </WidgetCard>
        </>
      }
    />
  );
}
