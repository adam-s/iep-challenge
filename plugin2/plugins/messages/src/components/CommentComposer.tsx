"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Eyebrow, Text } from "@plugin/ui";
import { commentOnDocumentAction } from "../actions.js";
import styles from "./CommentComposer.module.css";

interface CommentComposerProps {
  readonly documentId: string;
  readonly matterId: string;
}

export function CommentComposer(props: CommentComposerProps): ReactNode {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(): void {
    setError(null);
    startTransition(async () => {
      const result = await commentOnDocumentAction({
        documentId: props.documentId,
        matterId: props.matterId,
        body,
      });
      if (!result.ok) {
        setError(result.error ?? "Failed to post comment.");
        return;
      }
      setBody("");
      router.refresh();
    });
  }

  return (
    <div data-comment-composer data-component="comment-composer" className={styles.root}>
      <Eyebrow as="span">New comment</Eyebrow>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        placeholder="Comment for the team…"
        data-component="comment-composer-body"
        className={styles.textarea}
      />
      {error !== null && (
        <Text role="meta" as="p" color="var(--ui-danger)">
          {error}
        </Text>
      )}
      <div className={styles.actions}>
        <Button
          variant="primary"
          onClick={onSubmit}
          disabled={pending || body.trim().length === 0}
          data-act="messages.commentOnDocument"
        >
          {pending ? "Posting…" : "Post comment"}
        </Button>
      </div>
    </div>
  );
}
