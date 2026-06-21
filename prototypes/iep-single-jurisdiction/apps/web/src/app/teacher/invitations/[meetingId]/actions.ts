"use server";

import { performMutation, rsvpRecordedMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export type RsvpState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function rsvpAction(
  meetingId: string,
  _prev: RsvpState,
  formData: FormData,
): Promise<RsvpState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };

  const services = await getServices();
  const payload =
    formData.get("response") === "decline_with_input"
      ? {
          response: "decline_with_input" as const,
          writtenInput: String(formData.get("writtenInput") ?? ""),
        }
      : { response: "accept" as const };

  const result = await performMutation({
    persona,
    services,
    rawInput: { meetingId, payload },
    mutation: rsvpRecordedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath(`/teacher/invitations/${meetingId}`);
  revalidatePath("/teacher");
  return { ok: true };
}
