"use server";

import { evaluationTransitionedMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export type DraftReportActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export type FinalizeReportActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function draftReportAction(
  evaluationId: string,
  _prev: DraftReportActionState,
): Promise<DraftReportActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { evaluationId, to: "report_drafted" },
    mutation: evaluationTransitionedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/specialist/evaluations/${evaluationId}`);
  revalidatePath(`/specialist`);
  return { ok: true };
}

export async function finalizeReportAction(
  evaluationId: string,
  _prev: FinalizeReportActionState,
): Promise<FinalizeReportActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { evaluationId, to: "report_finalized" },
    mutation: evaluationTransitionedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/specialist/evaluations/${evaluationId}`);
  revalidatePath(`/specialist`);
  return { ok: true };
}
