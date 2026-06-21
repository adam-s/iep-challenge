"use server";

// Teacher compose action. Always opens a plan_team thread (FERPA-
// aligned practice keeps the CM in the loop on home-school
// correspondence about an IEP student — a teacher 1:1 to a parent
// without the CM would route around that). The plan_team thread
// already includes the CM by audience-resolution.
//
// Legal-floor audience-resolution is enforced inside
// services.messages.ensurePlanTeamThread. Defense-in-depth here is the
// scope.studentIds gate, which refuses a POST that names a student
// outside the teacher's roster.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export async function startTeacherThreadAction(
  formData: FormData,
): Promise<void> {
  const persona = await getCurrentPersona();
  if (
    !persona ||
    (persona.kind !== "teacher" &&
      persona.kind !== "case_manager" &&
      persona.kind !== "administrator")
  ) {
    redirect("/teacher/messages");
  }

  const studentIdRaw = formData.get("studentId");
  if (typeof studentIdRaw !== "string" || studentIdRaw.length === 0) {
    redirect("/teacher/messages");
  }
  const studentId = studentIdRaw;

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  if (!scope.studentIds.has(studentId)) {
    redirect("/teacher/messages");
  }

  // The plan_team thread is pinned to an IEP version, not a studentId
  // — resolve the latest effective version. A pre-finalize student
  // (no IEP version yet) cannot have a plan_team thread; bounce back
  // to the inbox with no thread created.
  const version = await services.ieps.getLatestEffectiveVersionForStudent(
    services.db,
    studentId,
  );
  if (!version) {
    redirect("/teacher/messages");
  }

  let threadId: string;
  try {
    const thread = await services.messages.ensurePlanTeamThread(services.db, {
      iepVersionId: version.id,
      actingPersonId: persona.personId,
    });
    threadId = thread.id;
  } catch {
    redirect("/teacher/messages");
  }

  revalidatePath("/teacher/messages");
  redirect(`/teacher/messages/${threadId}`);
}
