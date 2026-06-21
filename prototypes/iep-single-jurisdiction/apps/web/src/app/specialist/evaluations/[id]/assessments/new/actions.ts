"use server";

import { formDataToObject } from "@iep/data";
import {
  evaluationAssessmentAddedMutation,
  performMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../../lib/persona";

export type AddAssessmentState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function addAssessmentAction(
  evaluationId: string,
  _prev: AddAssessmentState,
  formData: FormData,
): Promise<AddAssessmentState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: evaluationAssessmentAddedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/specialist/evaluations/${evaluationId}`);
  revalidatePath("/specialist");
  redirect(`/specialist/evaluations/${evaluationId}?assessment=added`);
}
