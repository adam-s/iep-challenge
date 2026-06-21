"use server";

import { revalidatePath } from "next/cache";
import { getServerApi, runHostServerAction } from "@plugin/runtime";
import { identityApiRef } from "@plugin/core";

export interface SendMessageResult {
  readonly ok: boolean;
  readonly messageId?: string;
  readonly threadRootId?: string;
  readonly error?: string;
}

export async function sendMessageAction(input: {
  readonly matterId: string;
  readonly recipientPartyIds: readonly string[];
  readonly body: string;
  readonly subject?: string;
  readonly parentDocumentId?: string;
  readonly attachedDocumentIds?: readonly string[];
}): Promise<SendMessageResult> {
  const result = await runHostServerAction<{
    readonly messageId: string;
    readonly threadRootId: string;
  }>("messages.send", input);
  if (result.ok) {
    revalidatePath("/messages");
    return {
      ok: true,
      messageId: result.value.messageId,
      threadRootId: result.value.threadRootId,
    };
  }
  return { ok: false, error: result.error };
}

export async function markMessageReadAction(messageId: string): Promise<void> {

  

  const identity = await getServerApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === undefined || persona === null) return;
  const result = await runHostServerAction("messages.markRead", {
    messageId,
    accessorRole: persona.kind,
  });
  if (result.ok) {
    revalidatePath("/messages");
  }
}

export interface CommentOnDocumentResult {
  readonly ok: boolean;
  readonly messageId?: string;
  readonly error?: string;
}

export async function commentOnDocumentAction(input: {
  readonly documentId: string;
  readonly body: string;
  readonly matterId: string;
}): Promise<CommentOnDocumentResult> {
  const result = await runHostServerAction<{
    readonly messageId: string;
    readonly threadRootId: string;
  }>("messages.commentOnDocument", {
    documentId: input.documentId,
    body: input.body,
  });
  if (result.ok) {
    revalidatePath(
      `/matters/${input.matterId}/documents/${input.documentId}`,
    );
    revalidatePath("/messages");
    return { ok: true, messageId: result.value.messageId };
  }
  return { ok: false, error: result.error };
}
