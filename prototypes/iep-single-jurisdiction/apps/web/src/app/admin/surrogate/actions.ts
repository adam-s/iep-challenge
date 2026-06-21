"use server";

import { formDataToObject } from "@iep/data";
import {
  performMutation,
  surrogateAppointedMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../lib/composition";
import { getCurrentPersona } from "../../../lib/persona";

export type AppointActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function appointSurrogateAction(
  _prev: AppointActionState,
  formData: FormData,
): Promise<AppointActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: surrogateAppointedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/admin/surrogate`);
  return { ok: true };
}
