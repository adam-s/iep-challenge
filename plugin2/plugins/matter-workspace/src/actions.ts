"use server";

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";

export type PwnEvent = "SEND" | "ACKNOWLEDGE" | "OBJECT" | "VOID";

export interface AdvancePwnResult {
  readonly ok: boolean;
  readonly newState?: string;
  readonly error?: string;
}

const ACTION_BY_EVENT: Record<PwnEvent, string> = {
  SEND: "pwn.send",
  ACKNOWLEDGE: "pwn.acknowledge",
  OBJECT: "pwn.object",
  VOID: "pwn.void",
};

export async function advancePwnState(
  documentId: string,
  event: PwnEvent,
): Promise<AdvancePwnResult> {
  const actionName = ACTION_BY_EVENT[event];
  const result = await runHostServerAction<{ readonly newState: string }>(
    actionName,
    { documentId },
  );
  if (result.ok) {

    
    revalidatePath(`/matters`, "page");
    return { ok: true, newState: result.value.newState };
  }
  return { ok: false, error: result.error };
}
