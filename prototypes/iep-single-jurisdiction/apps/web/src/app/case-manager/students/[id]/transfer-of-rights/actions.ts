"use server";

import {
  performMutation,
  transitionTransferOfRightsSentMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type SendTransferOfRightsState =
  | { ok: true; sentCount: number; at: string }
  | { ok: false; error: string }
  | undefined;

// Enforces OBL-018 — 34 CFR §300.520 / TEC §29.017 transfer-of-rights
// notice. Fan-out is idempotent inside the mutation: already-sent
// recipients are skipped. The action just shuttles ids in and
// summarizes the count out.
export async function sendTransferOfRightsAction(
  studentId: string,
  iepVersionId: string,
  _prev: SendTransferOfRightsState,
  _formData: FormData,
): Promise<SendTransferOfRightsState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();

  const result = await performMutation({
    persona,
    services,
    rawInput: { studentId, iepVersionId },
    mutation: transitionTransferOfRightsSentMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath(`/case-manager/students/${studentId}`);
  revalidatePath(
    `/case-manager/students/${studentId}/transfer-of-rights`,
  );
  return {
    ok: true,
    sentCount: result.data.sent.length,
    at: new Date().toISOString(),
  };
}
