"use server";

import { formDataToObject } from "@iep/data";
import { messageSentMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

// Teacher composer write path. Mirrors the case-manager action shape so
// the audit ledger reads symmetrically (one `message.sent` verb per
// communication_thread aggregate).
//
// The load-bearing refusal is the audience-gate inside
// services.messages.sendHumanMessage — if the teacher's persona is not
// in thread_audience_resolutions for this threadId (e.g. the
// TEACHES/CASE_MANAGES edge ended, or they were never on the plan
// team), the mutation refuses without leaking thread existence.
// Persona-kind is NOT the gate; a teacher reassigned off a roster
// should not be able to reply to old plan-team threads they used to be
// part of.
//
// Three revalidate targets after a successful send:
//   - the thread detail (the new message appears in the transcript)
//   - the teacher inbox (recency reorder + unread badge refresh)
//   - the teacher home (any "needs reply" banner picks up the write)

export async function sendTeacherMessageAction(
  formData: FormData,
): Promise<void> {
  const persona = await getCurrentPersona();
  if (!persona) redirect("/");

  const services = await getServices();
  const raw = formDataToObject(formData);
  const threadId = typeof raw.threadId === "string" ? raw.threadId : "";

  const result = await performMutation({
    persona,
    services,
    rawInput: raw,
    mutation: messageSentMutation,
  });

  if (!result.ok) {
    redirect(
      `/teacher/messages/${threadId}?error=${encodeURIComponent(result.error)}`,
    );
  }

  revalidatePath(`/teacher/messages/${threadId}`);
  revalidatePath("/teacher/messages");
  revalidatePath("/teacher");
  redirect(`/teacher/messages/${threadId}?sent=1`);
}
