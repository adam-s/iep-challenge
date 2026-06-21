"use server";

import { formDataToObject } from "@iep/data";
import {
  consentDecidedMutation,
  performMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../lib/composition";
import { getCurrentPersona } from "../../../lib/persona";

export type ConsentDecisionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function decideConsentAction(
  _prev: ConsentDecisionState,
  formData: FormData,
): Promise<ConsentDecisionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: consentDecidedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/parent/consents");
  revalidatePath("/parent");
  return { ok: true };
}
