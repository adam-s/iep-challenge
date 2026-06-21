// Multi-select eligibility picker using shadcn's Combobox-multiple pattern
// (https://ui.shadcn.com/docs/components/radix/combobox).
//
// Texas allows a student to carry more than one eligibility condition
// (e.g., SLD + Speech Impairment, Autism + Intellectual Disability), so
// this is rendered as a chips-input combobox: type to filter, click to
// add, click the chip to remove.
//
// Labels follow Texas's vocabulary — "Deaf or Hard of Hearing" instead of
// "Auditory Impairment", "Emotional Disability" instead of "Emotional
// Disturbance" — so they read correctly to ARD committees in Texas
// districts.

"use client";

import * as React from "react";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";

export type EligibilityValue =
  | "autism"
  | "deaf_blindness"
  | "deaf_or_hard_of_hearing"
  | "emotional_disability"
  | "intellectual_disability"
  | "multiple_disabilities"
  | "orthopedic_impairment"
  | "other_health_impairment"
  | "specific_learning_disability"
  | "speech_impairment"
  | "traumatic_brain_injury"
  | "visual_impairment"
  | "developmental_delay"
  | "noncategorical_early_childhood";

export const ELIGIBILITY_LABELS: Record<EligibilityValue, string> = {
  autism: "Autism",
  deaf_blindness: "Deaf-Blindness",
  deaf_or_hard_of_hearing: "Deaf or Hard of Hearing",
  emotional_disability: "Emotional Disability",
  intellectual_disability: "Intellectual Disability",
  multiple_disabilities: "Multiple Disabilities",
  orthopedic_impairment: "Orthopedic Impairment",
  other_health_impairment: "Other Health Impairment",
  specific_learning_disability: "Specific Learning Disability",
  speech_impairment: "Speech Impairment",
  traumatic_brain_injury: "Traumatic Brain Injury",
  visual_impairment: "Visual Impairment",
  developmental_delay: "Developmental Delay",
  noncategorical_early_childhood: "Noncategorical Early Childhood",
};

export const ELIGIBILITY_VALUES = Object.keys(
  ELIGIBILITY_LABELS,
) as EligibilityValue[];

export function isEligibilityValue(v: unknown): v is EligibilityValue {
  return typeof v === "string" && v in ELIGIBILITY_LABELS;
}

export function EligibilityPicker({
  value,
  onChange,
  ariaLabel,
}: {
  value: EligibilityValue[];
  onChange: (next: EligibilityValue[]) => void;
  ariaLabel?: string;
}) {
  const anchor = useComboboxAnchor();

  return (
    <Combobox
      multiple
      autoHighlight
      items={ELIGIBILITY_VALUES}
      value={value}
      onValueChange={(next) =>
        onChange(
          // Defensive filter: Combobox in `multiple` mode can briefly
          // surface free-typed strings before matching to an item.
          // Only round-trip values that are members of the enum, so the
          // PATCH payload never carries garbage that the API would
          // reject with a generic 400.
          (Array.isArray(next) ? next : []).filter(isEligibilityValue),
        )
      }
      itemToStringLabel={(item: EligibilityValue) => ELIGIBILITY_LABELS[item]}
      aria-label={ariaLabel ?? "Eligibility categories"}
    >
      <ComboboxChips ref={anchor} className="w-full">
        <ComboboxValue>
          {(values: EligibilityValue[]) => (
            <React.Fragment>
              {values.map((v) => (
                <ComboboxChip key={v}>{ELIGIBILITY_LABELS[v]}</ComboboxChip>
              ))}
              <ComboboxChipsInput placeholder={values.length === 0 ? "Pick one or more…" : ""} />
            </React.Fragment>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>No matching categories.</ComboboxEmpty>
        <ComboboxList>
          {(item: EligibilityValue) => (
            <ComboboxItem key={item} value={item}>
              {ELIGIBILITY_LABELS[item]}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
