"use server";

import { amendmentRecordedMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type RecordAmendmentState =
  | { ok: true; meetingId: string }
  | { ok: false; error: string }
  | undefined;

// Enforces OBL-020. The domain validator already runs server-side
// inside amendmentRecordedMutation.validate(); this action just
// shuttles FormData into the typed payload.
export async function recordAmendmentAction(
  studentId: string,
  iepVersionId: string,
  _prev: RecordAmendmentState,
  formData: FormData,
): Promise<RecordAmendmentState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();

  const rawInput = {
    studentId,
    iepVersionId,
    fieldKind: String(formData.get("fieldKind") ?? ""),
    description: String(formData.get("description") ?? ""),
  };

  const result = await performMutation({
    persona,
    services,
    rawInput,
    mutation: amendmentRecordedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath(`/case-manager/students/${studentId}`);
  revalidatePath(`/case-manager/students/${studentId}/amendments`);
  redirect(
    `/case-manager/students/${studentId}/pwns/new?amendment=${result.data.meetingId}`,
  );
}
