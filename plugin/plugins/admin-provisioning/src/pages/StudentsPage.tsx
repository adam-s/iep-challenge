/**
 * /admin/students — student directory (rewritten iter 78 from scratch).
 *
 * Built per the design fundamentals in
 * plugin/temp/design-polish-reference.md:
 *   - Real <table> with sortable columns + sticky header
 *   - Tabular numerals on Grade + DOB columns
 *   - Status pill column with tone-matched bg/fg (Missing CM / etc.)
 *   - Filter chips for status (All / Missing CM / Missing teacher / Complete)
 *   - Search bar + density toggle in toolbar
 *   - "+ Add student" opens a Drawer with the combined student +
 *     first-guardian form (D-0051 still enforced atomically)
 *   - Empty state with prominent CTA, distinct from filtered-empty state
 *   - PersonaGate gates the page
 */
import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import { PersonaGate, type PageRenderContext } from "@plugin/ui";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import { meetingsApiRef } from "@plugin/plugin-meetings/apiRefs";
import { StudentsWorkspace } from "./StudentsWorkspace.js";

export async function StudentsPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const identity = await ctx.getApi(identityApiRef);
  const directory = await ctx.getApi(directoryApiRef);
  const meetings = await ctx.getApi(meetingsApiRef);
  const persona = await identity.getActivePersona();

  if (persona?.kind !== "administrator") {
    return (
      <PersonaGate
        persona={persona}
        requires="administrator"
        title="Students"
        surfaceDescription="District admin surface — add students with their first guardian."
      >
        {() => null}
      </PersonaGate>
    );
  }

  const students = meetings.listStudents();
  const allPeople = directory.list();
  const personIndex = new Map(allPeople.map((p) => [p.id, p.displayName]));
  const familyCandidates = allPeople
    .filter((p) => p.kind === "family")
    .map((p) => ({ id: p.id, displayName: p.displayName }));

  // Pre-resolve guardian names + per-student status server-side so
  // the client component is pure rendering.
  const rows = students.map((s) => {
    const cmCount = meetings.listCaseManagersForStudent(s.id).length;
    const tCount = meetings.listTeachersForStudent(s.id).length;
    const status: "missing_cm" | "missing_teacher" | "complete" =
      cmCount === 0
        ? "missing_cm"
        : tCount === 0
          ? "missing_teacher"
          : "complete";
    return {
      id: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      grade: s.grade,
      dateOfBirth: s.dateOfBirth,
      homeLanguage: s.homeLanguage,
      guardianNames: s.guardianPersonIds.map(
        (id) => personIndex.get(id) ?? id,
      ),
      status,
    };
  });

  return (
    <StudentsWorkspace
      students={rows}
      familyCandidates={familyCandidates}
    />
  );
}
