import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "danger";

interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  readonly variant?: ButtonVariant;
  readonly children: ReactNode;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: styles.primary ?? "",
  secondary: styles.secondary ?? "",
  danger: styles.danger ?? "",
};

export function Button(props: ButtonProps): ReactNode {
  const { variant: variantProp, children, ...rest } = props;
  const variant = variantProp ?? "secondary";
  return (
    <button
      type="button"
      data-component="button"
      data-component-variant={variant}
      {...rest}
      className={`${styles.button} ${VARIANT_CLASS[variant]}`}
    >
      {children}
    </button>
  );
}
