"use server";

import { formDataToObject } from "@iep/data";
import { goalCreatedMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../../lib/persona";

export type CreateGoalState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function createGoalAction(
  studentId: string,
  _prev: CreateGoalState,
  formData: FormData,
): Promise<CreateGoalState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const raw = formDataToObject(formData);
  const result = await performMutation({
    persona,
    services,
    rawInput: raw,
    mutation: goalCreatedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/students/${studentId}`);
  revalidatePath(`/case-manager`);
  redirect(`/case-manager/students/${studentId}?goal=created`);
}
