import type { ReactNode } from "react";
import styles from "./Badge.module.css";

export type BadgeTone =
  | "info"
  | "warn"
  | "accent"
  | "success"
  | "muted"
  | "danger";

interface BadgeProps {
  readonly children: ReactNode;
  readonly tone?: BadgeTone;
}

const TONE_CLASS: Record<BadgeTone, string> = {
  info: styles["tone-info"] ?? "",
  warn: styles["tone-warn"] ?? "",
  accent: styles["tone-accent"] ?? "",
  success: styles["tone-success"] ?? "",
  muted: styles["tone-muted"] ?? "",
  danger: styles["tone-danger"] ?? "",
};

export function Badge(props: BadgeProps): ReactNode {
  const tone = props.tone ?? "muted";
  return (
    <span
      data-component="badge"
      data-component-tone={tone}
      className={`${styles.badge} ${TONE_CLASS[tone]}`}
    >
      {props.children}
    </span>
  );
}
