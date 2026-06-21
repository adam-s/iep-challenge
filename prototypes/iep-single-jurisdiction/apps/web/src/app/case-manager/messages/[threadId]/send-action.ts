"use server";

import { formDataToObject } from "@iep/data";
import { messageSentMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

// Case-manager composer write path. Same shape as the parent action —
// performMutation carries parse + policy + audit; the audience-gate
// check inside sendHumanMessage refuses any CM whose audience
// projection doesn't include this thread (i.e. their CASE_MANAGES
// edge has ended) without leaking thread existence.
//
// Three revalidate targets:
//   - the thread detail (the new message appears in the transcript)
//   - the CM inbox (recency reorder + unread badge refresh)
//   - the case-manager home (any "needs reply" banner picks up the
//     write immediately)

export async function sendCaseManagerMessageAction(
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
      `/case-manager/messages/${threadId}?error=${encodeURIComponent(result.error)}`,
    );
  }

  revalidatePath(`/case-manager/messages/${threadId}`);
  revalidatePath("/case-manager/messages");
  revalidatePath("/case-manager");
  redirect(`/case-manager/messages/${threadId}?sent=1`);
}
