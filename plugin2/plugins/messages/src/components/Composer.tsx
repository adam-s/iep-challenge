"use client";

import { type ReactNode } from "react";
import { Button, Eyebrow, Text } from "@plugin/ui";
import {
  DocumentPicker,
  type CandidateDocument,
} from "./DocumentPicker.js";
import { RecipientPicker, type CandidateParty } from "./RecipientPicker.js";
import { useComposer, type ComposerMode } from "./useComposer.js";
import styles from "./Composer.module.css";

const MODE_LABEL: Record<ComposerMode, string> = {
  compose: "New message",
  reply: "Reply",
  replyAll: "Reply all",
  forward: "Forward",
};

const SUBJECT_PREFIX: Record<ComposerMode, string> = {
  compose: "",
  reply: "Re: ",
  replyAll: "Re: ",
  forward: "Fwd: ",
};

interface ComposerProps {
  readonly matterId: string;
  readonly matterTitle: string;
  readonly candidates: readonly CandidateParty[];
  readonly attachableDocuments: readonly CandidateDocument[];
  readonly mode?: ComposerMode;
  readonly initialBody?: string;
  readonly initialRecipientIds?: readonly string[];
  readonly parentDocumentId?: string;
  readonly threadSubject?: string;
  readonly returnTo?: string;
}

// View only: all UI state + the send flow live in useComposer; this is the
// markup wired to that controller.
export function Composer(props: ComposerProps): ReactNode {
  const c = useComposer({
    matterId: props.matterId,
    ...(props.mode !== undefined ? { mode: props.mode } : {}),
    ...(props.initialBody !== undefined ? { initialBody: props.initialBody } : {}),
    ...(props.initialRecipientIds !== undefined
      ? { initialRecipientIds: props.initialRecipientIds }
      : {}),
    ...(props.parentDocumentId !== undefined
      ? { parentDocumentId: props.parentDocumentId }
      : {}),
    ...(props.returnTo !== undefined ? { returnTo: props.returnTo } : {}),
  });

  return (
    <section data-composer data-component="composer" className={styles.root}>
      <header className={styles.header}>
        <Text role="heading" as="h3">
          {MODE_LABEL[c.mode]}
          {props.threadSubject !== undefined && (
            <Text role="heading" as="span" color="var(--ui-muted)">
              {" · "}
              {SUBJECT_PREFIX[c.mode]}
              {props.threadSubject}
            </Text>
          )}
        </Text>
        <Text role="meta" as="span">
          Matter · {props.matterTitle}
        </Text>
      </header>

      <div className={styles.field}>
        <Eyebrow as="span">Recipients</Eyebrow>
        {props.candidates.length === 0 ? (
          <Text role="meta" as="p">
            No matter team members found. Check the rights graph.
          </Text>
        ) : (
          <RecipientPicker
            candidates={props.candidates}
            selectedIds={c.selectedIds}
            onChange={(ids) => c.setSelectedIds(ids)}
            placeholder="Search by name or role…"
          />
        )}
      </div>

      {props.attachableDocuments.length > 0 && (
        <div className={styles.field}>
          <Eyebrow as="span">
            Attached documents
            <Text role="meta" as="span" color="var(--ui-subtle)">
              {" "}
              · optional
            </Text>
          </Eyebrow>
          <DocumentPicker
            candidates={props.attachableDocuments}
            selectedIds={c.attachmentIds}
            onChange={(ids) => c.setAttachmentIds(ids)}
            placeholder="Search this matter's documents…"
            restrictToPartyIds={c.selectedIds}
          />
        </div>
      )}

      <label className={styles.field}>
        <Eyebrow as="span">Message</Eyebrow>
        <textarea
          name="body"
          value={c.body}
          onChange={(e) => c.setBody(e.target.value)}
          rows={6}
          placeholder="Write a message…"
          data-component="composer-body"
          className={styles.textarea}
        />
      </label>

      {c.error !== null && (
        <Text role="meta" as="p" color="var(--ui-danger)">
          {c.error}
        </Text>
      )}

      <div className={styles.actions}>
        <Button
          variant="primary"
          onClick={() => c.submit()}
          disabled={!c.canSubmit}
          data-act="messages.send"
        >
          {c.pending ? "Sending…" : "Send"}
        </Button>
      </div>
    </section>
  );
}
