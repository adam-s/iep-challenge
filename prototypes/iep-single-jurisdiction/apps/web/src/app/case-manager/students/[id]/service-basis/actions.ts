"use server";

import {
  performMutation,
  serviceBasisUpsertedMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type ServiceBasisActionState =
  | { ok: true; savedAt: string }
  | { ok: false; error: string }
  | undefined;

// OBL-022 — upsert the team's individualization-rationale + 5-basis ack
// onto ieps.metadata.serviceBasisAttestation.
export async function upsertServiceBasisAction(
  iepId: string,
  studentId: string,
  _prev: ServiceBasisActionState,
  formData: FormData,
): Promise<ServiceBasisActionState> {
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
    mutation: serviceBasisUpsertedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/students/${studentId}/service-basis`);
  revalidatePath(`/case-manager/students/${studentId}`);
  return { ok: true, savedAt: new Date().toISOString() };
}
