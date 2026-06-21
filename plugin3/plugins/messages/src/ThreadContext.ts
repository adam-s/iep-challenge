/**
 * ThreadContext — the contract a contributed slot (e.g. the iep merge box) uses
 * to learn WHICH document the conversation is about. The documentId is only known
 * at runtime (a route param on /thread/:documentId, or a matter→IEP lookup in the
 * Change tab), so a wiring-time contribution can't receive it as a prop — it reads
 * it from this context, which ThreadView always provides. Contributors depend on
 * this hook (the host's contract); the host never imports the contributor.
 */
import { createContext, useContext } from "react";

const ThreadDocumentIdContext = createContext<string | undefined>(undefined);

export const ThreadDocumentIdProvider = ThreadDocumentIdContext.Provider;

/** The id of the document the surrounding ThreadView is rendering. */
export function useThreadDocumentId(): string {
  const id = useContext(ThreadDocumentIdContext);
  if (id === undefined) throw new Error("useThreadDocumentId must be used inside a ThreadView");
  return id;
}
