"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendMessageAction } from "../actions.js";

// The composer's UI state + submit orchestration, lifted out of the view
// (component-logic-separation.md): the hook owns the ephemeral draft state
// and the send→navigate flow; the Composer component is then just markup
// wired to this controller. The business logic itself (recipient/matter
// validation, the §300.503-style rules) lives in the messages.send server
// action this calls — not here and not in the component.

export type ComposerMode = "compose" | "reply" | "replyAll" | "forward";

export interface UseComposerInput {
  readonly matterId: string;
  readonly mode?: ComposerMode;
  readonly initialBody?: string;
  readonly initialRecipientIds?: readonly string[];
  readonly parentDocumentId?: string;
  readonly returnTo?: string;
}

export interface ComposerController {
  readonly mode: ComposerMode;
  readonly body: string;
  setBody(value: string): void;
  readonly selectedIds: readonly string[];
  setSelectedIds(ids: readonly string[]): void;
  readonly attachmentIds: readonly string[];
  setAttachmentIds(ids: readonly string[]): void;
  readonly error: string | null;
  readonly pending: boolean;
  /** body present AND at least one recipient AND not mid-send. */
  readonly canSubmit: boolean;
  submit(): void;
}

export function useComposer(input: UseComposerInput): ComposerController {
  const router = useRouter();
  const mode = input.mode ?? "compose";
  const [body, setBody] = useState(input.initialBody ?? "");
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(
    input.initialRecipientIds ?? [],
  );
  const [attachmentIds, setAttachmentIds] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(): void {
    setError(null);
    startTransition(async () => {
      const result = await sendMessageAction({
        matterId: input.matterId,
        recipientPartyIds: selectedIds,
        body,
        ...(attachmentIds.length > 0
          ? { attachedDocumentIds: attachmentIds }
          : {}),
        ...(input.parentDocumentId !== undefined
          ? { parentDocumentId: input.parentDocumentId }
          : {}),
      });
      if (!result.ok) {
        setError(result.error ?? "Failed to send.");
        return;
      }
      setBody("");
      setSelectedIds([]);
      setAttachmentIds([]);
      if (result.threadRootId !== undefined) {
        router.push(`/messages?thread=${result.threadRootId}`);
      } else if (input.returnTo !== undefined) {
        router.push(input.returnTo);
      } else {
        router.push("/messages");
      }
    });
  }

  const canSubmit =
    !pending && body.trim().length > 0 && selectedIds.length > 0;

  return {
    mode,
    body,
    setBody,
    selectedIds,
    setSelectedIds,
    attachmentIds,
    setAttachmentIds,
    error,
    pending,
    canSubmit,
    submit,
  };
}
