"use server";

// Boundary shim for the eligibility-decision composer block. The
// verbs + policies live in plugin-eligibility as defineServerAction
// "eligibility.determineEligible" / "...determineNotEligible". This
// file's only job is form-data → runHostServerAction + revalidate.
// §300.306 requires (a) a disability category for "eligible" and
// (b) a written basis for either decision — both enforced inside
// the plugin handlers; this shim just shuttles the strings through.

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";

export async function determineEligibleAction(
  formData: FormData,
): Promise<void> {
  const matterId = pickString(formData, "matterId");
  const workflowId = pickString(formData, "workflowId");
  const category = pickString(formData, "category");
  const basis = pickString(formData, "basis");
  const result = await runHostServerAction("eligibility.determineEligible", {
    workflowId,
    category,
    basis,
  });
  if (!result.ok) {
    throw new Error(result.error ?? "eligibility.determineEligible denied");
  }
  revalidatePath(`/matters/${matterId}/workflows/${workflowId}`, "layout");
  revalidatePath(`/matters/${matterId}`, "layout");
}

export async function determineNotEligibleAction(
  formData: FormData,
): Promise<void> {
  const matterId = pickString(formData, "matterId");
  const workflowId = pickString(formData, "workflowId");
  const basis = pickString(formData, "basis");
  const result = await runHostServerAction(
    "eligibility.determineNotEligible",
    { workflowId, basis },
  );
  if (!result.ok) {
    throw new Error(result.error ?? "eligibility.determineNotEligible denied");
  }
  revalidatePath(`/matters/${matterId}/workflows/${workflowId}`, "layout");
  revalidatePath(`/matters/${matterId}`, "layout");
}

function pickString(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`eligibilityDecisionActions: ${key} missing`);
  }
  return v;
}
