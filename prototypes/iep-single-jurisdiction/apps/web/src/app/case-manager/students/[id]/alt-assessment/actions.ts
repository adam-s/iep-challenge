"use server";

import {
  altAssessmentUpsertedMutation,
  performMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type AltAssessmentActionState =
  | { ok: true; savedAt: string }
  | { ok: false; error: string }
  | undefined;

// OBL-029 — upsert the per-content-area participation + justification
// payload onto ieps.metadata.alternateAssessment.
export async function upsertAltAssessmentAction(
  iepId: string,
  studentId: string,
  _prev: AltAssessmentActionState,
  formData: FormData,
): Promise<AltAssessmentActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const payloadJson = formData.get("payloadJson");
  if (typeof payloadJson !== "string") {
    return { ok: false, error: "Form payload was malformed — please retry." };
  }
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepId, studentId, payloadJson },
    mutation: altAssessmentUpsertedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/students/${studentId}/alt-assessment`);
  revalidatePath(`/case-manager/students/${studentId}`);
  return { ok: true, savedAt: new Date().toISOString() };
}
