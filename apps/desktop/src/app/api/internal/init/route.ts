import { NextResponse } from "next/server";
import {
  listAllGoals,
  listAllStudents,
  listTemplates,
} from "@/lib/db/queries";

/**
 * Phone-session bootstrap: the relay-client.cjs hits this endpoint once
 * after the pair is bound and forwards the result to the phone over the
 * encrypted channel. The phone flow is student → goal → run, so each
 * goal carries its template's items inline (no separate template fetch).
 */
export function GET() {
  const templates = listTemplates();
  const templatesById = new Map(templates.map((t) => [t.id, t]));
  const goals = listAllGoals()
    .filter((g) => g.status === "active")
    .map((g) => {
      const tpl = templatesById.get(g.templateId);
      return {
        id: g.id,
        studentId: g.studentId,
        templateId: g.templateId,
        name: g.name,
        criterionType: g.criterionType,
        criterionTarget: g.criterionTarget,
        status: g.status,
        items: tpl?.items ?? [],
      };
    });
  // Don't list students who have nothing capturable on the phone —
  // tapping them lands on an empty state with no action. (e.g. the
  // "recently-mastered" synth archetype has every goal status=met.)
  const studentIdsWithActiveGoals = new Set(goals.map((g) => g.studentId));
  const students = listAllStudents()
    .filter((s) => studentIdsWithActiveGoals.has(s.id))
    .map((s) => ({
      id: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      grade: s.grade,
      dateOfBirth: s.dateOfBirth,
    }));
  return NextResponse.json({ students, goals });
}
