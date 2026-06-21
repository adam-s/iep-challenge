import type { ReactNode } from "react";
import { Avatar, personaKindToAvatarTone } from "./Avatar.js";
import styles from "./PersonChip.module.css";

export interface PartyLike {
  readonly displayName: string;
  readonly kind: string;
  readonly role: string;
  readonly initials: string;
}

interface PersonChipProps {
  readonly party: PartyLike;
  readonly variant?: "row" | "compact";
   
  readonly href?: string;
}

export function PersonChip(props: PersonChipProps): ReactNode {
  const variant = props.variant ?? "row";
  const tone = personaKindToAvatarTone(props.party.kind);

  const inner =
    variant === "compact" ? (
      <>
        <Avatar initials={props.party.initials} tone={tone} size={18} />
        <span className={styles.compactLabel}>{props.party.displayName}</span>
      </>
    ) : (
      <>
        <Avatar initials={props.party.initials} tone={tone} size={32} />
        <div className={styles.body}>
          <span className={`${styles.line} ${styles.name}`}>
            {props.party.displayName}
          </span>
          <span className={`${styles.line} ${styles.role}`}>
            {props.party.role}
          </span>
        </div>
      </>
    );

  const className = variant === "compact" ? styles.compact : styles.row;
  if (props.href !== undefined) {
    return (
      <a
        href={props.href}
        data-component="person-chip"
        data-component-variant={variant}
        title={`${props.party.displayName} · ${props.party.role}`}
        className={className}
      >
        {inner}
      </a>
    );
  }
  return (
    <div
      data-component="person-chip"
      data-component-variant={variant}
      title={`${props.party.displayName} · ${props.party.role}`}
      className={className}
    >
      {inner}
    </div>
  );
}
