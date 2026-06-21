"use server";

// Thin Next.js boundary shim. The actual save verb + its policy live
// in plugin-iep as defineServerAction "iep.updateSections". This
// file's only job is form-data → runHostServerAction dispatch +
// revalidate. Mirrors plugins/pwn/src/server-actions.ts shape — no
// hand-coded auth, no domain knowledge.

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";

export interface SaveIepResult {
  readonly ok: boolean;
  readonly error?: string;
}

export async function saveIepSectionsAction(
  formData: FormData,
): Promise<void> {
  const goals = parseRowsFromFormData(formData, "goal", [
    "text",
    "baseline",
    "target",
    "measurementCadence",
    "standardAlignment",
  ]);
  const services = parseRowsFromFormData(formData, "service", [
    "type",
    "minutesPerWeek",
    "frequency",
    "location",
    "providerRole",
    "startDate",
    "endDate",
  ]);
  const accommodations = parseRowsFromFormData(formData, "accommodation", [
    "text",
    "scope",
    "rationale",
  ]);
  const transition = parseTransitionFromFormData(formData);
  const input = {
    matterId: pickString(formData, "matterId"),
    documentId: pickString(formData, "documentId"),
    ...optString(formData, "concerns"),
    ...optString(formData, "vision"),
    ...optString(formData, "plaafp"),
    ...optString(formData, "progressMeasurement"),
    ...optString(formData, "placementSetting"),
    ...(goals !== null ? { goals } : {}),
    ...(services !== null ? { services } : {}),
    ...(accommodations !== null ? { accommodations } : {}),
    ...(transition !== null ? { transition } : {}),
  };
  const result = await runHostServerAction("iep.updateSections", input);
  if (result.ok) {
    revalidatePath(
      `/matters/${input.matterId}/documents/${input.documentId}`,
      "layout",
    );
    revalidatePath(
      `/matters/${input.matterId}/documents/${input.documentId}/edit`,
      "layout",
    );
  } else {
    // The server-action registry's policy denial surfaces as
    // result.error. Throw so Next's error boundary renders a 4xx
    // — UI gating should have prevented this surface from
    // submitting in the first place.
    throw new Error(result.error ?? "iep.updateSections denied");
  }
}

function pickString(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`saveIepSectionsAction: ${key} missing`);
  }
  return v;
}

function optString(formData: FormData, key: string): Record<string, string> {
  const v = formData.get(key);
  if (typeof v !== "string") return {};
  return { [key]: v };
}

// Structured-array sections (goals / services / accommodations) are
// encoded as one hidden `<prefix>-id` input per row (so multi-row
// pages produce an ordered id list via FormData.getAll), plus
// `<prefix>-<id>-<field>` inputs per editable field. The composer
// never sends a partial array; if the user touched the section we
// get the complete set back. Returns null when no id inputs are
// present — caller treats that as "don't update this section."
// Transition section: three string-array textareas (one entry per
// line) plus an optional age-of-majority date. Returns null when
// the composer didn't render this card (the textareas aren't in
// the form), so caller skips the field entirely. Returns an object
// even when all four entries are blank — saving an empty transition
// stays semantically distinct from "no transition card was on the
// form" so a user CAN clear out previously-saved transition data.
function parseTransitionFromFormData(
  formData: FormData,
): {
  readonly postSecondaryGoals: readonly string[];
  readonly transitionServices: readonly string[];
  readonly coursesOfStudy?: readonly string[];
  readonly ageOfMajorityNoticeDate?: string;
} | null {
  const marker = formData.get("transition-included");
  if (marker !== "1") return null;
  const lines = (key: string): readonly string[] => {
    const v = formData.get(key);
    if (typeof v !== "string") return [];
    return v
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  };
  const date = formData.get("transition-ageOfMajorityNoticeDate");
  return {
    postSecondaryGoals: lines("transition-postSecondaryGoals"),
    transitionServices: lines("transition-transitionServices"),
    coursesOfStudy: lines("transition-coursesOfStudy"),
    ...(typeof date === "string" && date.length > 0
      ? { ageOfMajorityNoticeDate: date }
      : {}),
  };
}

function parseRowsFromFormData(
  formData: FormData,
  prefix: string,
  fields: readonly string[],
): readonly Record<string, string>[] | null {
  const rawIds = formData.getAll(`${prefix}-id`);
  if (rawIds.length === 0) return null;
  const out: Record<string, string>[] = [];
  for (const rawId of rawIds) {
    if (typeof rawId !== "string" || rawId.length === 0) continue;
    const row: Record<string, string> = { id: rawId };
    for (const field of fields) {
      const v = formData.get(`${prefix}-${rawId}-${field}`);
      if (typeof v === "string" && v.length > 0) row[field] = v;
    }
    out.push(row);
  }
  return out;
}
