"use server";

import { formDataToObject } from "@iep/data";
import { messageSentMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

// Parent-side composer write path (messaging-spec §9 "Composer + send
// path"). The detail page renders a plain HTML form that POSTs into
// this action; we hand the FormData to performMutation, which carries
// the parse + policy + audience + audit-emit pipeline through
// messageSentMutation.
//
// On success we revalidate the thread detail (so the new message
// appears in the chronological list) plus the parent inbox (so any
// downstream unread/recency badging refreshes) and redirect back to
// the same thread URL. On failure we surface the error via a query
// string the page can read back into a banner; the form payload is
// dropped because Next.js server actions don't round-trip it natively
// without a useActionState wrapper, and Phase 3 keeps the composer
// surface plain HTML per the task spec.

export async function sendParentMessageAction(formData: FormData): Promise<void> {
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
      `/parent/messages/${threadId}?error=${encodeURIComponent(result.error)}`,
    );
  }

  revalidatePath(`/parent/messages/${threadId}`);
  revalidatePath("/parent/messages");
  revalidatePath("/parent");
  redirect(`/parent/messages/${threadId}?sent=1`);
}
