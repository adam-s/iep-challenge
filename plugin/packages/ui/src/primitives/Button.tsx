/**
 * Button — primary action primitive.
 *
 * Variants distilled from the iep-app-shells gallery
 * (prototypes/iep-app-shells/src/app/(app)/gallery/buttons) plus
 * the actual usage in plugin/apps/host:
 *
 *   variant="solid"   → CTA buttons (form submit, "Send broadcast",
 *                        "Draft PWN", "Present safeguards"). Indigo
 *                        accent background, white text.
 *   variant="outline" → row actions and secondary buttons
 *                        ("Acknowledge", "Send", "Switch"). Hairline
 *                        border, soft-canvas background, ink text.
 *
 *   size="md"         → CTAs (px-4 py-1.5 text-sm font-medium)
 *   size="sm"         → row actions (px-3 py-1 text-xs)
 *
 *   loading           → swaps the label for a spinner; sets disabled
 *   disabled          → standard html disabled; visual: opacity 50%,
 *                        cursor not-allowed
 *
 * No "use client" — pure rendering. Hooks live in the consumer.
 *
 * Per D-0033 (variant API shape): named string variants over utility-
 * class slots. Passes className / style through for escape hatches.
 * Add variants only when a real consumer needs one; "ghost" / "soft" /
 * "destructive" / sizes "xs" / "lg" are unused today.
 */
import type {
  ButtonHTMLAttributes,
  CSSProperties,
  ReactNode,
} from "react";

/** Iter 75: `subtle` (translucent-accent fill, indigo text — Linear's
 *  default primary button) replaces `solid` as the right default for
 *  most form submits. `solid` (full accent, white text) is still
 *  available for true CTAs (Broadcast send, etc.) — reserve it for
 *  the one button that's the page's headline action. */
export type ButtonVariant = "solid" | "outline" | "subtle";
export type ButtonSize = "sm" | "md";

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "size"> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  /**
   * When true, the button shows a spinner in place of its label and
   * sets `disabled`. The button's children are still rendered (so
   * width is preserved across the loading swap).
   */
  readonly loading?: boolean;
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: "rounded-md px-3 py-1 text-xs",
  md: "rounded-md px-4 py-1.5 text-sm font-medium",
};

const VARIANT_STYLE: Record<ButtonVariant, CSSProperties> = {
  solid: {
    background: "var(--ui-accent)",
    color: "var(--ui-surface)",
    border: "1px solid transparent",
  },
  outline: {
    background: "var(--ui-canvas-soft)",
    color: "var(--ui-ink)",
    border: "1px solid var(--ui-hairline)",
  },
  subtle: {
    background: "var(--ui-accent-soft)",
    color: "var(--ui-accent-strong)",
    border: "1px solid var(--ui-accent-soft-border)",
  },
};

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  solid: "",
  outline: "",
  subtle: "",
};

export function Button(props: ButtonProps): ReactNode {
  const {
    variant = "solid",
    size = "md",
    loading = false,
    disabled,
    className,
    style,
    children,
    type = "button",
    ...rest
  } = props;
  const isDisabled = disabled === true || loading;
  const composedClass = [SIZE_CLASS[size], VARIANT_CLASS[variant], className]
    .filter(Boolean)
    .join(" ");
  const composedStyle: CSSProperties = {
    ...VARIANT_STYLE[variant],
    opacity: isDisabled ? 0.5 : 1,
    cursor: isDisabled ? "not-allowed" : "pointer",
    ...style,
  };
  return (
    <button
      type={type}
      disabled={isDisabled}
      className={composedClass}
      style={composedStyle}
      {...rest}
    >
      {loading ? <Spinner /> : children}
    </button>
  );
}

function Spinner(): ReactNode {
  // 14×14 spinning ring, color inherits via currentColor.
  return (
    <span
      aria-label="loading"
      className="inline-block"
      style={{
        width: "0.875rem",
        height: "0.875rem",
        border: "2px solid currentColor",
        borderTopColor: "transparent",
        borderRadius: "50%",
        animation: "ui-spin 0.6s linear infinite",
        verticalAlign: "middle",
      }}
    />
  );
}
