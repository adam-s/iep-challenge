import type { ReactNode } from "react";
import { DocumentIcon } from "../icons/DocumentIcon.js";
import styles from "./AttachmentChipStrip.module.css";

export interface AttachmentChipData {
  readonly documentId: string;
  readonly title: string;
  readonly typeLabel: string;
  readonly href: string;
}

interface AttachmentChipStripProps {
  readonly attachments: readonly AttachmentChipData[];
}

export function AttachmentChipStrip(
  props: AttachmentChipStripProps,
): ReactNode {
  if (props.attachments.length === 0) return null;
  return (
    <div aria-label="Attached documents" data-component="attachment-chip-strip" className={styles.strip}>
      {props.attachments.map((a) => (
        <a key={a.documentId} href={a.href} data-component="attachment-chip-strip-chip" className={styles.chip}>
          <DocumentIcon />
          <span className={styles.title}>{a.title}</span>
          <span className={styles.typeLabel}>· {a.typeLabel}</span>
          <span aria-hidden="true" className={styles.openCta}>
            Open →
          </span>
        </a>
      ))}
    </div>
  );
}

