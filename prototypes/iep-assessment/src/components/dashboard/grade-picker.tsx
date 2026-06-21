// Texas K-12 grade-level select, built as a single-select Combobox so the
// chrome matches the EligibilityPicker. The schema column is `text`
// (free-form) for forward flexibility — Texas IEPs run to age 22 — but
// the standard set is fixed and a typed Combobox prevents typo drift.

"use client";

import * as React from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox";

export type GradeValue =
  | "PK"
  | "K"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "11"
  | "12"
  | "transition";

export const GRADE_OPTIONS: { value: GradeValue; label: string }[] = [
  { value: "PK", label: "Pre-K" },
  { value: "K", label: "Kindergarten" },
  { value: "1", label: "Grade 1" },
  { value: "2", label: "Grade 2" },
  { value: "3", label: "Grade 3" },
  { value: "4", label: "Grade 4" },
  { value: "5", label: "Grade 5" },
  { value: "6", label: "Grade 6" },
  { value: "7", label: "Grade 7" },
  { value: "8", label: "Grade 8" },
  { value: "9", label: "Grade 9" },
  { value: "10", label: "Grade 10" },
  { value: "11", label: "Grade 11" },
  { value: "12", label: "Grade 12" },
  { value: "transition", label: "Transition (18–22)" },
];

export const VALUE_TO_LABEL: Record<GradeValue, string> = Object.fromEntries(
  GRADE_OPTIONS.map((o) => [o.value, o.label]),
) as Record<GradeValue, string>;

export function isGradeValue(v: unknown): v is GradeValue {
  return typeof v === "string" && v in VALUE_TO_LABEL;
}

export function GradePicker({
  value,
  onChange,
  id,
  ariaLabel,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  id?: string;
  ariaLabel?: string;
}) {
  const anchor = useComboboxAnchor();

  return (
    <Combobox
      autoHighlight
      items={GRADE_OPTIONS.map((o) => o.value)}
      value={value ?? ""}
      onValueChange={(next) =>
        // Defensive filter: only accept known grade values. A free-typed
        // string the user never selected slips back to null.
        onChange(isGradeValue(next) ? next : null)
      }
      itemToStringLabel={(item: string) =>
        VALUE_TO_LABEL[item as GradeValue] ?? item
      }
      aria-label={ariaLabel ?? "Grade level"}
    >
      <ComboboxInput
        id={id}
        showClear
        placeholder="(unset)"
        className="w-full"
      />
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>No matching grades.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {VALUE_TO_LABEL[item as GradeValue]}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
