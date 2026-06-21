"use client";

/**
 * FormCard — `<form>` with Card chrome + standard stacking (iter 77 step 2).
 *
 * Replaces the identical wrapper at:
 *   - StaffAddForm.tsx:77-85 (`flex max-w-xl flex-col gap-4 rounded-md
 *     border p-4` + hairline border + surface bg)
 *   - StudentAddForm.tsx:100-108 (same exact classes)
 *   - AssignmentAddForm.tsx (close variant: gap-3, p-3)
 *
 * Three reusable choices baked in:
 *   - max-width default "xl" (matches the existing 2-form convention)
 *   - gap-related (12px) default between children (Field rows, error,
 *     button bar) — matches the audit's "related" spacing tier
 *   - radius-md + hairline border + surface bg from tokens
 *
 * Consumers compose it with Field / FormError / ButtonBar from
 * Form.tsx. Owns the `<form>` element so consumers don't have to
 * remember to wrap in <form onSubmit={...}>.
 *
 *   <FormCard onSubmit={onSubmit} data-form="add-staff">
 *     <Field label="Display name" required>
 *       <TextInput value={name} onChange={...} />
 *     </Field>
 *     <FormError error={error} />
 *     <ButtonBar>
 *       <Button type="submit" variant="subtle">Add</Button>
 *     </ButtonBar>
 *   </FormCard>
 */
import type { CSSProperties, FormHTMLAttributes, ReactNode } from "react";

export type FormCardMaxWidth = "sm" | "md" | "lg" | "xl" | "2xl" | "full";
export type FormCardGap = "tight" | "related" | "section";

export interface FormCardProps
  extends Omit<FormHTMLAttributes<HTMLFormElement>, "className"> {
  readonly maxWidth?: FormCardMaxWidth;
  readonly gap?: FormCardGap;
  readonly children: ReactNode;
  /** Optional class extension — applied AFTER the primitive's own
   *  Tailwind classes. Use sparingly; prefer composition. */
  readonly className?: string;
}

const MAX_WIDTH_CLASS: Record<FormCardMaxWidth, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  full: "max-w-full",
};

const GAP_TOKEN: Record<FormCardGap, string> = {
  tight: "var(--ui-gap-tight)",
  related: "var(--ui-gap-related)",
  section: "var(--ui-gap-section)",
};

export function FormCard(props: FormCardProps): ReactNode {
  const {
    maxWidth = "xl",
    gap = "related",
    children,
    className,
    style,
    ...rest
  } = props;
  const composedClass = [
    "flex flex-col border p-4",
    MAX_WIDTH_CLASS[maxWidth],
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const composedStyle: CSSProperties = {
    gap: GAP_TOKEN[gap],
    borderRadius: "var(--ui-radius-md)",
    borderColor: "var(--ui-hairline)",
    background: "var(--ui-surface)",
    ...style,
  };
  return (
    <form className={composedClass} style={composedStyle} {...rest}>
      {children}
    </form>
  );
}
