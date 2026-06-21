"use server";

import { formDataToObject } from "@iep/data";
import { evaluationTransitionedMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type EligibilityActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// Eligibility lives on its own sibling route (/eligibility) — same
// reasoning as /reed: this is a meaningful workflow that deserves its
// own URL, its own back-link, its own ScopeRefusal posture. The action
// composes the worksheet-derived outcome string with the
// evaluationTransitionedMutation (to: "eligibility_determined").
export async function recordEligibilityAction(
  evaluationId: string,
  _prev: EligibilityActionState,
  formData: FormData,
): Promise<EligibilityActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  // Hidden inputs supply evaluationId + the target state; the form
  // collects eligibilityOutcome text composed client-side from the
  // structured worksheet.
  const raw = formDataToObject(formData);
  const result = await performMutation({
    persona,
    services,
    rawInput: { ...raw, evaluationId, to: "eligibility_determined" },
    mutation: evaluationTransitionedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/specialist/evaluations/${evaluationId}`);
  revalidatePath(`/specialist`);
  redirect(`/specialist/evaluations/${evaluationId}?eligibility=saved`);
}
