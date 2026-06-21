"use server";

import {
  lreHarmfulEffectsUpsertedMutation,
  performMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type LREActionState =
  | { ok: true; savedAt: string }
  | { ok: false; error: string }
  | undefined;

export async function upsertLREHarmfulEffectsAction(
  iepId: string,
  studentId: string,
  _prev: LREActionState,
  formData: FormData,
): Promise<LREActionState> {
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
    mutation: lreHarmfulEffectsUpsertedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/students/${studentId}/lre-harmful-effects`);
  revalidatePath(`/case-manager/students/${studentId}`);
  return { ok: true, savedAt: new Date().toISOString() };
}
