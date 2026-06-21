"use server";

import { pwnDraftedMutation, performMutation } from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../../lib/persona";

export type DraftPwnState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// PWN draft has two structured arrays (evaluationBasis +
// optionsConsidered). The form collects one row per array via real
// labeled inputs (per CLAUDE.md "Patterns" — no React-state-only
// payloads). This action assembles the arrays server-side.
export async function draftPwnAction(
  studentId: string,
  _prev: DraftPwnState,
  formData: FormData,
): Promise<DraftPwnState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();

  const get = (name: string): string =>
    String(formData.get(name) ?? "").trim();

  const evaluationBasis: Array<{
    kind: string;
    reference: string;
    reviewedAt?: string;
  }> = [];
  const basisKind = get("basisKind");
  const basisReference = get("basisReference");
  const basisReviewedAt = get("basisReviewedAt");
  if (basisKind.length > 0 && basisReference.length > 0) {
    evaluationBasis.push({
      kind: basisKind,
      reference: basisReference,
      ...(basisReviewedAt ? { reviewedAt: basisReviewedAt } : {}),
    });
  }

  const optionsConsidered: Array<{ option: string; reasonRejected: string }> =
    [];
  const optionLabel = get("optionLabel");
  const optionRejected = get("optionRejected");
  if (optionLabel.length > 0 && optionRejected.length > 0) {
    optionsConsidered.push({
      option: optionLabel,
      reasonRejected: optionRejected,
    });
  }

  const rawInput = {
    studentId,
    triggerEvent: get("triggerEvent"),
    triggerScope: get("triggerScope"),
    parentLanguage: get("parentLanguage"),
    actionDescription: get("actionDescription"),
    rationale: get("rationale"),
    evaluationBasis,
    proceduralSafeguardsStatement: get("proceduralSafeguardsStatement"),
    parentAssistanceSources: get("parentAssistanceSources"),
    optionsConsidered,
    otherRelevantFactors: get("otherRelevantFactors"),
  };

  const result = await performMutation({
    persona,
    services,
    rawInput,
    mutation: pwnDraftedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/students/${studentId}`);
  revalidatePath(`/admin/pwns`);
  redirect(`/case-manager/students/${studentId}?pwn=drafted`);
}
