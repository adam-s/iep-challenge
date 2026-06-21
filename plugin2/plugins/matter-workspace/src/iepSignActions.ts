"use server";

// Thin Next.js boundary shim. The actual sign verb + its policy live
// in plugin-iep as defineServerAction "iep.signAsRole". This file's
// only job is form-data → runHostServerAction dispatch + revalidate.
// Mirrors plugins/pwn/src/server-actions.ts shape — no hand-coded
// allow-lists, no domain knowledge.

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";

export async function signIepAsRoleAction(
  formData: FormData,
): Promise<void> {
  const input = {
    matterId: pickString(formData, "matterId"),
    documentId: pickString(formData, "documentId"),
    role: pickString(formData, "role"),
    partyId: pickString(formData, "partyId"),
    posture: pickString(formData, "posture"),
  };
  const result = await runHostServerAction("iep.signAsRole", input);
  if (result.ok) {
    revalidatePath(
      `/matters/${input.matterId}/documents/${input.documentId}`,
      "layout",
    );
  } else {
    throw new Error(result.error ?? "iep.signAsRole denied");
  }
}

function pickString(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`signIepAsRoleAction: ${key} missing`);
  }
  return v;
}
