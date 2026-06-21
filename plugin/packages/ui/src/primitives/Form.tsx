/**
 * Form layout primitives — FormSection, Field, TextInput, TextArea,
 * FormFooter.
 *
 * Lifted from prototypes/iep-app-shells/src/components/forms/form-section.tsx
 * with three adaptations:
 *   1. --shell-* tokens → --ui-* tokens.
 *   2. The prototype's hardcoded `bg-white` becomes var(--ui-surface).
 *   3. FormFooter renders its buttons through the Button primitive
 *      rather than re-rolling the styling.
 *
 * What each does:
 *   FormSection — section with a sticky 260-wide label column on the
 *                  left and a flex-1 content column on the right
 *                  (single-column on mobile). Hairline border-top.
 *   Field       — labeled input wrapper with optional helper text and
 *                  required-marker asterisk.
 *   TextInput   — base <input> with rounded-md hairline border, focus
 *                  ring, surface background.
 *   TextArea    — same shape, multi-line.
 *   FormFooter  — sticky bottom bar with optional note + secondary +
 *                  primary buttons. Backdrop blur via rgba surface.
 *
 * No "use client" — pure rendering, no hooks. The consumer wires
 * onChange and submission.
 *
 * Per the design doc's no-debt constraint #5: these primitives are
 * extracted because three forms in apps/host (NewBroadcastForm, the
 * PWN draft form in PwnSection, the admin section editor's
 * FormRenderer-driven layout) all hand-roll the same label/helper/
 * input pattern. The FormRenderer engine remains separate — it
 * generates form descriptors and drives complex sub-trees; these
 * primitives are the visual layer beneath simple forms.
 */
import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import { Button } from "./Button.js";

export interface FormSectionProps {
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
}

export function FormSection(props: FormSectionProps): ReactNode {
  return (
    <section
      className="grid grid-cols-1 gap-6 py-8 md:grid-cols-[260px_1fr]"
      style={{ borderTop: "1px solid var(--ui-hairline)" }}
    >
      <div>
        <h2
          className="text-base font-medium tracking-tight text-ink"
          
        >
          {props.title}
        </h2>
        {props.description !== undefined ? (
          <p
            className="mt-1.5 text-sm leading-relaxed text-muted"
            
          >
            {props.description}
          </p>
        ) : null}
      </div>
      <div className="space-y-5">{props.children}</div>
    </section>
  );
}

export interface FieldProps {
  readonly label: string;
  readonly helper?: string;
  readonly required?: boolean;
  readonly children: ReactNode;
}

export function Field(props: FieldProps): ReactNode {
  return (
    <label className="block">
      <span
        className="mb-1 inline-flex items-baseline gap-1 text-sm font-medium text-ink"
        
      >
        {props.label}
        {props.required === true ? (
          <span className="text-danger" aria-label="required">
            *
          </span>
        ) : null}
      </span>
      {props.children}
      {props.helper !== undefined ? (
        <span
          className="mt-1 block text-xs leading-relaxed text-muted"
          
        >
          {props.helper}
        </span>
      ) : null}
    </label>
  );
}

export type TextInputProps = InputHTMLAttributes<HTMLInputElement>;

export function TextInput(props: TextInputProps): ReactNode {
  const { className, style, ...rest } = props;
  return (
    <input
      {...rest}
      className={[
        "block w-full rounded-md border px-3 py-2 text-sm outline-none transition-shadow focus:ring-2 focus:ring-[var(--ui-focus-ring-color)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        background: "var(--ui-surface)",
        borderColor: "var(--ui-hairline)",
        color: "var(--ui-ink)",
        ...style,
      }}
    />
  );
}

export type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export function TextArea(props: TextAreaProps): ReactNode {
  const { className, style, ...rest } = props;
  return (
    <textarea
      {...rest}
      className={[
        "block w-full rounded-md border px-3 py-2 text-sm outline-none transition-shadow focus:ring-2 focus:ring-[var(--ui-focus-ring-color)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        background: "var(--ui-surface)",
        borderColor: "var(--ui-hairline)",
        color: "var(--ui-ink)",
        minHeight: 96,
        ...style,
      }}
    />
  );
}

/**
 * Iter 77 step 2: FormError — single-line error indicator rendered
 * inside a form. Replaces the inline `<p className="text-xs text-danger"
 *  data-form-error>{error}</p>`
 * repeated across StaffAddForm.tsx:106-114 and StudentAddForm.tsx:173-181.
 *
 * Hidden when `error` is null/undefined so callers can `<FormError
 * error={error} />` without conditional wrapping.
 */
export interface FormErrorProps {
  readonly error: string | null | undefined;
}

export function FormError(props: FormErrorProps): ReactNode {
  if (props.error === null || props.error === undefined) return null;
  return (
    <p
      className="text-xs text-danger"
      
      data-form-error
    >
      {props.error}
    </p>
  );
}

/**
 * Iter 77 step 2: ButtonBar — right-aligned (or justify-between) row
 * of action buttons. Replaces `<div className="flex justify-end">`
 * patterns at StaffAddForm.tsx:115 + StudentAddForm.tsx:182 +
 * AssignmentAddForm.tsx (and many future forms).
 *
 * `align="end"` (default) right-aligns; `align="between"` distributes
 * (note left + buttons right). Pairs with FormCard.
 */
export interface ButtonBarProps {
  readonly align?: "end" | "between" | "start";
  readonly children: ReactNode;
}

export function ButtonBar(props: ButtonBarProps): ReactNode {
  const justify =
    props.align === "between"
      ? "justify-between"
      : props.align === "start"
        ? "justify-start"
        : "justify-end";
  return (
    <div className={`flex items-center gap-2 ${justify}`} data-button-bar>
      {props.children}
    </div>
  );
}

export interface FormFooterProps {
  readonly primary: string;
  readonly secondary?: string;
  readonly note?: string;
  readonly onPrimaryClick?: () => void;
  readonly onSecondaryClick?: () => void;
  readonly primaryType?: "button" | "submit";
  readonly primaryDisabled?: boolean;
  readonly primaryLoading?: boolean;
}

export function FormFooter(props: FormFooterProps): ReactNode {
  return (
    <footer
      className="sticky bottom-0 flex items-center justify-between gap-3 px-8 py-4"
      style={{
        borderTop: "1px solid var(--ui-hairline)",
        background: "rgba(255, 255, 255, 0.92)",
        backdropFilter: "blur(4px)",
      }}
    >
      {props.note !== undefined ? (
        <span
          className="text-xs leading-relaxed text-muted"
          
        >
          {props.note}
        </span>
      ) : (
        <span />
      )}
      <div className="flex gap-2">
        {props.secondary !== undefined ? (
          <Button
            variant="outline"
            {...(props.onSecondaryClick !== undefined
              ? { onClick: props.onSecondaryClick }
              : {})}
          >
            {props.secondary}
          </Button>
        ) : null}
        <Button
          type={props.primaryType ?? "submit"}
          {...(props.onPrimaryClick !== undefined
            ? { onClick: props.onPrimaryClick }
            : {})}
          {...(props.primaryDisabled !== undefined
            ? { disabled: props.primaryDisabled }
            : {})}
          {...(props.primaryLoading !== undefined
            ? { loading: props.primaryLoading }
            : {})}
        >
          {props.primary}
        </Button>
      </div>
    </footer>
  );
}
