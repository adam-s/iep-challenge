"use server";

// Parent compose action. Materializes (or returns the existing)
// parent_cm_1to1 thread for the chosen child, then redirects into the
// thread detail surface so the family can type their first message.
//
// All legal gates live in services.messages.ensureParentCmThread:
//   - the helper resolves audience against the live rights graph
//     (GUARDIAN_OF + CASE_MANAGES on the studentId), so a family who
//     somehow POSTs a studentId outside scope materializes a thread
//     they cannot see (no audience-resolution row matches them).
//   - the route still defends-in-depth by checking scope.studentIds
//     before invoking the helper — a malicious POST gets a redirect
//     back to /parent/messages instead of a server error.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export async function startParentCmThreadAction(
  formData: FormData,
): Promise<void> {
  const persona = await getCurrentPersona();
  if (!persona || persona.kind !== "guardian") {
    redirect("/parent/messages");
  }

  const studentIdRaw = formData.get("studentId");
  if (typeof studentIdRaw !== "string" || studentIdRaw.length === 0) {
    redirect("/parent/messages");
  }
  const studentId = studentIdRaw;

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);

  // Defense-in-depth: a guardian can only open a thread about a child
  // they're a guardian of. The audience-resolution floor in
  // ensureParentCmThread would also catch this (the resulting thread
  // would be invisible to the actor), but refusing here gives a clean
  // bounce-back to the inbox instead of a stranded thread row.
  if (!scope.studentIds.has(studentId)) {
    redirect("/parent/messages");
  }

  let threadId: string;
  try {
    const thread = await services.messages.ensureParentCmThread(services.db, {
      studentId,
      actingPersonId: persona.personId,
    });
    threadId = thread.id;
  } catch {
    redirect("/parent/messages");
  }

  revalidatePath("/parent/messages");
  redirect(`/parent/messages/${threadId}`);
}
