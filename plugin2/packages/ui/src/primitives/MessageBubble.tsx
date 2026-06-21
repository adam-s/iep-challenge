import type { ReactNode } from "react";
import { Avatar, type AvatarTone } from "./Avatar.js";
import { DateTime } from "./DateTime.js";
import { Text } from "./Text.js";
import styles from "./MessageBubble.module.css";

interface MessageBubbleProps {
  readonly authorInitials: string;
  readonly authorName: string;
  readonly authorTone?: AvatarTone;
  readonly authorRole?: string;
  readonly bodyText: string;
  readonly timestamp: string;
   
  readonly unread?: boolean;
   
  readonly footer?: ReactNode;
   
  readonly background?: "surface" | "canvas-soft";
}

export function MessageBubble(props: MessageBubbleProps): ReactNode {
  const tone = props.authorTone ?? "muted";
  const bgClass =
    props.background === "canvas-soft"
      ? styles["bg-canvas-soft"]
      : styles["bg-surface"];
  const unreadClass = props.unread === true ? styles["bubble--unread"] : "";
  return (
    <article
      data-component="message-bubble"
      data-component-unread={props.unread === true ? "true" : "false"}
      className={`${styles.bubble} ${bgClass ?? ""} ${unreadClass ?? ""}`}
    >
      <Avatar initials={props.authorInitials} tone={tone} size={32} />
      <div className={styles.body}>
        <header className={styles.header}>
          <Text role="body-row" as="span">
            {props.authorName}
          </Text>
          {props.authorRole !== undefined && (
            <Text role="meta" as="span">
              · {props.authorRole}
            </Text>
          )}
          <span className={styles.timestamp}>
            <DateTime
              iso={props.timestamp}
              format="datetime"
              role="meta"
              color="var(--ui-subtle)"
            />
          </span>
        </header>
        <Text role="prose" style={{ whiteSpace: "pre-wrap" }}>
          {props.bodyText}
        </Text>
        {props.footer !== undefined && (
          <div className={styles.footer}>{props.footer}</div>
        )}
      </div>
    </article>
  );
}
