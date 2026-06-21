"use server";

// Next.js boundary shim for the PWN composer. The verb + policy
// live in plugin-pwn as defineServerAction "pwn.updateBody"; this
// file's only job is form-data → runHostServerAction dispatch +
// revalidate. Mirrors saveIepSectionsAction / saveMeetingNoticeBodyAction
// in shape — no hand-coded auth, no domain knowledge.

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";

export async function savePwnBodyAction(formData: FormData): Promise<void> {
  const matterId = pickString(formData, "matterId");
  const documentId = pickString(formData, "documentId");
  const input = {
    workflowId: documentId,
    ...optString(formData, "proposedAction"),
    ...optString(formData, "reasonForAction"),
    ...optString(formData, "evaluationSources"),
    ...optString(formData, "proceduralSafeguards"),
    ...optString(formData, "parentResources"),
    ...optString(formData, "alternativesConsidered"),
    ...optString(formData, "otherFactors"),
  };
  const result = await runHostServerAction("pwn.updateBody", input);
  if (result.ok) {
    revalidatePath(`/matters/${matterId}/documents/${documentId}`, "layout");
    revalidatePath(`/matters/${matterId}/documents/${documentId}/edit`, "layout");
    revalidatePath(`/matters/${matterId}`, "layout");
  } else {
    throw new Error(result.error ?? "pwn.updateBody denied");
  }
}

function pickString(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`savePwnBodyAction: ${key} missing`);
  }
  return v;
}

function optString(formData: FormData, key: string): Record<string, string> {
  const v = formData.get(key);
  if (typeof v !== "string") return {};
  return { [key]: v };
}
