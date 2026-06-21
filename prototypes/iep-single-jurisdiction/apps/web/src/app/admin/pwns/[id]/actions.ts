"use server";

import { performMutation, pwnSentMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

// Enforces OBL-014 — flips a drafted PWN to delivered via the
// state-machine gate in nextPwnStatus. Channel comes from the form;
// validated against PWN_DELIVERY_CHANNELS.
export async function sendPwnAction(
  pwnId: string,
  formData: FormData,
): Promise<void> {
  const persona = await getCurrentPersona();
  if (!persona) redirect("/");
  const services = await getServices();

  const result = await performMutation({
    persona,
    services,
    rawInput: {
      pwnId,
      deliveryChannel: String(formData.get("deliveryChannel") ?? ""),
    },
    mutation: pwnSentMutation,
  });
  if (!result.ok) {
    redirect(`/admin/pwns/${pwnId}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath("/admin/pwns");
  revalidatePath(`/admin/pwns/${pwnId}`);
  redirect(`/admin/pwns/${pwnId}?ok=delivered`);
}
