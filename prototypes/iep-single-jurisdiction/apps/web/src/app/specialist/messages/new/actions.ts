"use server";

// Specialist compose action. Opens a plan_team thread for the chosen
// student's latest effective IEP version.
//
// Legal-floor audience-resolution is enforced inside
// services.messages.ensurePlanTeamThread. Defense-in-depth here is
// the scope.studentIds gate, which refuses a POST that names a
// student outside the specialist's served set.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export async function startSpecialistThreadAction(
  formData: FormData,
): Promise<void> {
  const persona = await getCurrentPersona();
  if (
    !persona ||
    (persona.kind !== "specialist" &&
      persona.kind !== "case_manager" &&
      persona.kind !== "administrator")
  ) {
    redirect("/specialist/messages");
  }

  const studentIdRaw = formData.get("studentId");
  if (typeof studentIdRaw !== "string" || studentIdRaw.length === 0) {
    redirect("/specialist/messages");
  }
  const studentId = studentIdRaw;

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  if (!scope.studentIds.has(studentId)) {
    redirect("/specialist/messages");
  }

  // plan_team is pinned to an IEP version. Pre-finalize students
  // can't have one; bounce back.
  const version = await services.ieps.getLatestEffectiveVersionForStudent(
    services.db,
    studentId,
  );
  if (!version) {
    redirect("/specialist/messages");
  }

  let threadId: string;
  try {
    const thread = await services.messages.ensurePlanTeamThread(services.db, {
      iepVersionId: version.id,
      actingPersonId: persona.personId,
    });
    threadId = thread.id;
  } catch {
    redirect("/specialist/messages");
  }

  revalidatePath("/specialist/messages");
  redirect(`/specialist/messages/${threadId}`);
}
