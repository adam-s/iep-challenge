"use server";

import { formDataToObject } from "@iep/data";
import {
  performMutation,
  section504AnnualReviewCompletedMutation,
  section504ReevaluationCompletedMutation,
  section504SafeguardsRecordedMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export type CompletionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function recordReevaluationAction(
  _prev: CompletionState,
  formData: FormData,
): Promise<CompletionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: section504ReevaluationCompletedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/admin/section-504");
  revalidatePath(`/admin/section-504/${result.data.planId}`);
  return { ok: true };
}

export type SafeguardsActionState =
  | { ok: true; milestone: string }
  | { ok: false; error: string }
  | undefined;

// OBL-066 / §104.36 — record the delivery of a §504 procedural-
// safeguards notice for one milestone.
export async function recordSafeguardsAction(
  _prev: SafeguardsActionState,
  formData: FormData,
): Promise<SafeguardsActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: section504SafeguardsRecordedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/admin/section-504/${result.data.planId}`);
  return { ok: true, milestone: result.data.milestone };
}

export async function recordAnnualReviewAction(
  _prev: CompletionState,
  formData: FormData,
): Promise<CompletionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: formDataToObject(formData),
    mutation: section504AnnualReviewCompletedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/admin/section-504");
  revalidatePath(`/admin/section-504/${result.data.planId}`);
  return { ok: true };
}
