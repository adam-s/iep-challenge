"use server";

import { performMutation, saiPlanUpsertedMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type SaiActionState =
  | { ok: true; savedAt: string }
  | { ok: false; error: string }
  | undefined;

export async function upsertSaiPlanAction(
  iepId: string,
  studentId: string,
  _prev: SaiActionState,
  formData: FormData,
): Promise<SaiActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const payloadJson = formData.get("payloadJson");
  if (typeof payloadJson !== "string") {
    return { ok: false, error: "Form payload was malformed — please retry." };
  }
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepId, studentId, payloadJson },
    mutation: saiPlanUpsertedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/students/${studentId}/sai`);
  revalidatePath(`/case-manager/students/${studentId}`);
  return { ok: true, savedAt: new Date().toISOString() };
}
