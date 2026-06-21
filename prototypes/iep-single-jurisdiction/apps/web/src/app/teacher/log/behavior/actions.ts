"use server";

import { formDataToObject } from "@iep/data";
import { observationLoggedMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export type LogObservationState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function logBehaviorObservationAction(
  _prev: LogObservationState,
  formData: FormData,
): Promise<LogObservationState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };

  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: observationLoggedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/teacher/log/behavior");
  revalidatePath("/teacher");
  return { ok: true };
}
