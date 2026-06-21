"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * RadioGroup / CheckboxGroup — labeled, vertically stacked option lists.
 *
 * Replaces ad-hoc `<label><input type="radio" />…</label>` blocks scattered
 * across consent, RSVP, manifest, and supplement editors. Each option draws
 * the same row treatment so the entire app's choice surfaces look uniform.
 */

interface ChoiceOption {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

interface ChoiceGroupBaseProps {
  name: string;
  options: ChoiceOption[];
  layout?: "stacked" | "inline";
  className?: string;
  disabled?: boolean;
}

interface RadioGroupProps extends ChoiceGroupBaseProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
}

export function RadioGroupField({
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  required,
  disabled,
  layout = "stacked",
  className,
}: RadioGroupProps) {
  const isControlled = value !== undefined;
  return (
    <div
      role="radiogroup"
      data-field="radio-group"
      className={cn(
        layout === "stacked" ? "space-y-2" : "flex flex-wrap gap-2",
        className,
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          data-choice-option
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-md border border-border-hairline bg-bg-surface px-3 py-2 transition-colors",
            "hover:bg-bg-surface-muted",
            "has-[:checked]:border-ring-focus has-[:checked]:bg-bg-surface",
            "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            required={required}
            disabled={disabled || option.disabled}
            {...(isControlled
              ? {
                  checked: value === option.value,
                  onChange: (e) => {
                    if (e.currentTarget.checked) onValueChange?.(option.value);
                  },
                }
              : { defaultChecked: defaultValue === option.value })}
            className="mt-1 size-4 accent-status-info"
          />
          <div className="min-w-0 space-y-0.5">
            <span className="block text-body text-fg-default">{option.label}</span>
            {option.description ? (
              <span className="block text-label text-fg-muted">
                {option.description}
              </span>
            ) : null}
          </div>
        </label>
      ))}
    </div>
  );
}

interface CheckboxGroupProps extends ChoiceGroupBaseProps {
  values?: string[];
  defaultValues?: string[];
  onValuesChange?: (values: string[]) => void;
}

export function CheckboxGroupField({
  name,
  options,
  values,
  defaultValues,
  onValuesChange,
  disabled,
  layout = "stacked",
  className,
}: CheckboxGroupProps) {
  const isControlled = values !== undefined;
  return (
    <div
      role="group"
      data-field="checkbox-group"
      className={cn(
        layout === "stacked" ? "space-y-2" : "flex flex-wrap gap-2",
        className,
      )}
    >
      {options.map((option) => {
        const checked = isControlled ? values?.includes(option.value) : undefined;
        const defaultChecked = !isControlled
          ? defaultValues?.includes(option.value)
          : undefined;
        return (
          <label
            key={option.value}
            data-choice-option
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-md border border-border-hairline bg-bg-surface px-3 py-2 transition-colors",
              "hover:bg-bg-surface-muted",
              "has-[:checked]:border-ring-focus has-[:checked]:bg-bg-surface",
              "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
            )}
          >
            <input
              type="checkbox"
              name={name}
              value={option.value}
              disabled={disabled || option.disabled}
              {...(isControlled
                ? {
                    checked: checked ?? false,
                    onChange: (e) => {
                      const next = new Set(values ?? []);
                      if (e.currentTarget.checked) next.add(option.value);
                      else next.delete(option.value);
                      onValuesChange?.(Array.from(next));
                    },
                  }
                : { defaultChecked })}
              className="mt-1 size-4 accent-status-info"
            />
            <div className="min-w-0 space-y-0.5">
              <span className="block text-body text-fg-default">{option.label}</span>
              {option.description ? (
                <span className="block text-label text-fg-muted">
                  {option.description}
                </span>
              ) : null}
            </div>
          </label>
        );
      })}
    </div>
  );
}

export type { ChoiceOption };
