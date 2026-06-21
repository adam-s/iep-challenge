import type { ReactNode } from "react";
import type { Document, DocumentRenderContext } from "@plugin/document";
import { Text } from "@plugin/ui";
import styles from "./MessageRenderer.module.css";
import type { MessageProfile } from "./types.js";

export function renderMessageBody(
  document: Document,
  _ctx: DocumentRenderContext,
): ReactNode {
  const profile = document.profile as unknown as MessageProfile;
  const threadRootId = profile.threadRootDocumentId ?? document.id;
  return (
    <div data-component="message-body" className={styles.root}>
      <Text role="prose" style={{ whiteSpace: "pre-wrap" }}>
        {profile.body}
      </Text>
      <div className={styles.threadLink}>
        <a
          href={`/messages?thread=${threadRootId}`}
          data-component="message-body-open-thread"
          className={styles.openThreadLink}
        >
          Open in thread →
        </a>
      </div>
    </div>
  );
}
