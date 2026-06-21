"use server";

// CM compose action. Picks one of two ensure helpers depending on the
// chosen thread flavor:
//   - parent_cm_1to1: services.messages.ensureParentCmThread(studentId)
//   - plan_team: services.messages.ensurePlanTeamThread(iepVersionId)
//
// The legal-floor audience-resolution is enforced inside both ensure
// helpers — the route doesn't re-implement the gate. Defense-in-depth
// here is the scope.studentIds check, which refuses a POST that names
// a student the CM isn't assigned to.
//
// For plan_team flavor the route also has to resolve the student's
// latest effective IEP version (the ensure helper pivots on
// iepVersionId, not studentId). If the student has no IEP yet, we fall
// back to parent_cm_1to1 — opening a plan_team thread before there is
// a plan is a non-sequitur; the parents-only channel still works.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

type ThreadFlavor = "parent_cm_1to1" | "plan_team";

function parseFlavor(v: FormDataEntryValue | null): ThreadFlavor {
  if (v === "plan_team") return "plan_team";
  return "parent_cm_1to1";
}

export async function startCaseManagerThreadAction(
  formData: FormData,
): Promise<void> {
  const persona = await getCurrentPersona();
  if (
    !persona ||
    (persona.kind !== "case_manager" && persona.kind !== "administrator")
  ) {
    redirect("/case-manager/messages");
  }

  const studentIdRaw = formData.get("studentId");
  if (typeof studentIdRaw !== "string" || studentIdRaw.length === 0) {
    redirect("/case-manager/messages");
  }
  const studentId = studentIdRaw;
  const flavor = parseFlavor(formData.get("threadFlavor"));

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  if (!scope.studentIds.has(studentId)) {
    redirect("/case-manager/messages");
  }

  let threadId: string | null = null;

  if (flavor === "plan_team") {
    // Resolve the student's latest effective IEP version. If none
    // exists yet (pre-finalize), fall back to parent_cm_1to1 — the
    // plan_team thread is pinned to a version and won't materialize
    // sensibly without one.
    const version = await services.ieps.getLatestEffectiveVersionForStudent(
      services.db,
      studentId,
    );
    if (version) {
      try {
        const thread = await services.messages.ensurePlanTeamThread(
          services.db,
          {
            iepVersionId: version.id,
            actingPersonId: persona.personId,
          },
        );
        threadId = thread.id;
      } catch {
        // Fall through to parent_cm_1to1 fallback below.
      }
    }
  }

  if (!threadId) {
    try {
      const thread = await services.messages.ensureParentCmThread(
        services.db,
        {
          studentId,
          actingPersonId: persona.personId,
        },
      );
      threadId = thread.id;
    } catch {
      redirect("/case-manager/messages");
    }
  }

  revalidatePath("/case-manager/messages");
  redirect(`/case-manager/messages/${threadId}`);
}
