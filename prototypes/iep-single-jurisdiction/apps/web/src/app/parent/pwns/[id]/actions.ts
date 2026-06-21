"use server";

import { performMutation, pwnAcknowledgedMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export async function acknowledgePwnAction(pwnId: string): Promise<void> {
  const persona = await getCurrentPersona();
  if (!persona) redirect("/");
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { pwnId },
    mutation: pwnAcknowledgedMutation,
  });
  if (!result.ok) {
    redirect(
      `/parent/pwns/${pwnId}?error=${encodeURIComponent(result.error)}`,
    );
  }
  revalidatePath(`/parent/pwns/${pwnId}`);
  revalidatePath("/parent");
  redirect(`/parent/pwns/${pwnId}?ok=1`);
}
