"use server";

// Boundary shim for the §300.530(e) manifestation determination
// composer. The verbs + policies live in plugin-manifestation as
// defineServerAction "manifestation.determineIsManifestation" /
// "...determineNotManifestation"; this file's only job is form-data →
// runHostServerAction + revalidate.
//
// Per §300.530(e)(1): the team must determine whether (1) the conduct
// was caused by or had a direct and substantial relationship to the
// child's disability, AND (2) the conduct was the direct result of
// the LEA's failure to implement the IEP. If EITHER is yes, the
// conduct is a manifestation. The "Is" handler requires the booleans
// for both prongs plus a written basis for each; the "Not" handler
// requires only the written basis (booleans default to false).

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";

export async function determineIsManifestationAction(
  formData: FormData,
): Promise<void> {
  const matterId = pickString(formData, "matterId");
  const workflowId = pickString(formData, "workflowId");
  const result = await runHostServerAction(
    "manifestation.determineIsManifestation",
    {
      workflowId,
      relatednessIsManifestation:
        formData.get("relatednessIsManifestation") === "yes",
      implementationFailureCausedIt:
        formData.get("implementationFailureCausedIt") === "yes",
      relatednessBasis: pickString(formData, "relatednessBasis"),
      implementationBasis: pickString(formData, "implementationBasis"),
    },
  );
  if (!result.ok) {
    throw new Error(
      result.error ?? "manifestation.determineIsManifestation denied",
    );
  }
  revalidatePath(`/matters/${matterId}/workflows/${workflowId}`, "layout");
  revalidatePath(`/matters/${matterId}`, "layout");
}

export async function determineNotManifestationAction(
  formData: FormData,
): Promise<void> {
  const matterId = pickString(formData, "matterId");
  const workflowId = pickString(formData, "workflowId");
  const result = await runHostServerAction(
    "manifestation.determineNotManifestation",
    {
      workflowId,
      relatednessBasis: pickString(formData, "relatednessBasis"),
      implementationBasis: pickString(formData, "implementationBasis"),
    },
  );
  if (!result.ok) {
    throw new Error(
      result.error ?? "manifestation.determineNotManifestation denied",
    );
  }
  revalidatePath(`/matters/${matterId}/workflows/${workflowId}`, "layout");
  revalidatePath(`/matters/${matterId}`, "layout");
}

function pickString(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`manifestationDecisionActions: ${key} missing`);
  }
  return v;
}
