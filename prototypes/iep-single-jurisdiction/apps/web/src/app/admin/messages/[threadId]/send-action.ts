"use server";

// Administrator REPLY composer write path. Mirrors the case-manager
// action shape: performMutation carries parse + policy + audit; the
// audience-gate check inside sendHumanMessage refuses any admin whose
// audience projection doesn't include this thread without leaking
// thread existence. The administrator persona has the broadest read
// scope of any staff role, but write access is still gated by the
// materialized audience projection — being able to read a thread does
// not by itself grant the right to post into it.
//
// SCOPE — REPLY ONLY. This action handles replies to threads the
// administrator is already audience-resolved into. Authoring a NEW
// district_announcement is a separate workflow that needs an
// audience-selector picker (which sub-set of the district: a building,
// a grade band, a service area, the whole district). That surface is
// deferred to a future cycle; do not extend this action to cover it —
// add a dedicated /admin/messages/new route with its own server
// action when that cycle lands.
//
// Three revalidate targets:
//   - the thread detail (the new message appears in the transcript)
//   - the admin inbox (recency reorder + unread badge refresh)
//   - the admin home (any "needs reply" banner picks up the write
//     immediately)

import { formDataToObject } from "@iep/data";
import { messageSentMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export async function sendAdminMessageAction(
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
      `/admin/messages/${threadId}?error=${encodeURIComponent(result.error)}`,
    );
  }

  revalidatePath(`/admin/messages/${threadId}`);
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  redirect(`/admin/messages/${threadId}?sent=1`);
}
