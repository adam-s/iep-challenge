"use server";

import { formDataToObject } from "@iep/data";
import { goalUpdatedMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../../../lib/persona";

export type UpdateGoalState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function updateGoalAction(
  studentId: string,
  _prev: UpdateGoalState,
  formData: FormData,
): Promise<UpdateGoalState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: goalUpdatedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/students/${studentId}`);
  revalidatePath(`/case-manager`);
  redirect(`/case-manager/students/${studentId}?goal=updated`);
}
