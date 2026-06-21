import type { ReactNode } from "react";
import type { PersonaKind } from "@plugin/core";
import styles from "./Avatar.module.css";

export type AvatarTone =
  | "accent" 
  | "warn" 
  | "info" 
  | "success" 
  | "muted"; 

interface AvatarProps {
  readonly initials: string;
  readonly tone?: AvatarTone;
  readonly size?: number;
}

const TONE_CLASS: Record<AvatarTone, string> = {
  accent: styles["tone-accent"] ?? "",
  warn: styles["tone-warn"] ?? "",
  info: styles["tone-info"] ?? "",
  success: styles["tone-success"] ?? "",
  muted: styles["tone-muted"] ?? "",
};

export function Avatar(props: AvatarProps): ReactNode {
  const tone = props.tone ?? "muted";
  const size = props.size ?? 32;
  return (
    <span
      aria-hidden="true"
      data-component="avatar"
      data-component-size={String(size)}
      className={`${styles.avatar} ${TONE_CLASS[tone]}`}
      style={{
        width: size,
        height: size,

        fontSize: Math.round(size * 0.42),
      }}
    >
      {props.initials}
    </span>
  );
}

export function personaKindToAvatarTone(
  kind: PersonaKind | string,
): AvatarTone {
  switch (kind) {
    case "student":
      return "accent";
    case "family":
      return "warn";
    case "case_manager":
    case "special_ed_teacher":
    case "gen_ed_teacher":
      return "info";
    case "evaluator":
    case "related_service_provider":
      return "success";
    case "administrator":
    case "auditor":
    default:
      return "muted";
  }
}
