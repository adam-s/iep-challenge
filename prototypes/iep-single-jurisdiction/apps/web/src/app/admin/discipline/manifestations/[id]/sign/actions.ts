"use server";

import { formDataToObject } from "@iep/data";
import {
  disciplineManifestationSignedMutation,
  performMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../../lib/persona";

export type SignManifestationState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function signManifestationAction(
  manifestationId: string,
  _prev: SignManifestationState,
  formData: FormData,
): Promise<SignManifestationState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { ...formDataToObject(formData), manifestationId },
    mutation: disciplineManifestationSignedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/admin");
  revalidatePath(`/admin/discipline/manifestations/${manifestationId}/sign`);
  redirect("/admin?mdr=signed");
}
