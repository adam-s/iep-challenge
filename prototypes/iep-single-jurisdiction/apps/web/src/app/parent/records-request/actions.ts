"use server";

import {
  performMutation,
  recordsRequestedMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../lib/composition";
import { getCurrentPersona } from "../../../lib/persona";

export type FileRecordsRequestState =
  | { ok: true; requestId: string; at: string }
  | { ok: false; error: string }
  | undefined;

// Family-side records-access request per 34 CFR §300.613 (OBL-047).
// The 45-day response window is stamped server-side by
// createRecordsRequest — this action just shuttles FormData in.
export async function fileRecordsRequestAction(
  _prev: FileRecordsRequestState,
  formData: FormData,
): Promise<FileRecordsRequestState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();

  const rawInput = {
    studentId: String(formData.get("studentId") ?? ""),
    scope: String(formData.get("scope") ?? ""),
    description: (() => {
      const v = String(formData.get("description") ?? "").trim();
      return v.length > 0 ? v : undefined;
    })(),
  };

  const result = await performMutation({
    persona,
    services,
    rawInput,
    mutation: recordsRequestedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/parent/records-request");
  return {
    ok: true,
    requestId: result.data.id,
    at: new Date().toISOString(),
  };
}
