"use server";

import {
  noticeAcknowledgedMutation,
  performMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export type AcknowledgeNoticeState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// The action returns state rather than redirecting — using redirect()
// from a server action hit a Next 16 runtime quirk that surfaced as
// "TypeError: Cannot set property message of which has only a getter".
// The page re-renders with the acknowledged timestamp on next read.
export async function acknowledgeNoticeAction(
  noticeId: string,
  _prev: AcknowledgeNoticeState,
): Promise<AcknowledgeNoticeState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { noticeId },
    mutation: noticeAcknowledgedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/parent/notices/${noticeId}`);
  revalidatePath("/parent");
  return { ok: true };
}
