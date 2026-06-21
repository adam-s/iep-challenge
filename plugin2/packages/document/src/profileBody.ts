import type { Document } from "./types.js";

export function profileBody<T extends object>(doc: Document): T {
  return ((doc.profile as { body?: T } | undefined)?.body ?? {}) as T;
}

export function profileRecipientIds(doc: Document): readonly string[] {
  return (
    (doc.profile as { recipientPartyIds?: readonly string[] })
      .recipientPartyIds ?? []
  );
}
