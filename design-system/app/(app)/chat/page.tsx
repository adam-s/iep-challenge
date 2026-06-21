import { Panes } from "@/components/layout";
import { canPerform } from "@/lib/personas";
import { getViewerPersona } from "@/lib/viewer";
import { ChatClient } from "./chat-client";

// /chat — team threads + family DMs with unread/read-state and mark-read-on-open,
// consistent with /mail. The page is an async Server Component that reads the
// viewer and gates posting (plan.message); the conversation list + reader + the
// composer all hold state, so they live in a "use client" island.
export default async function ChatPage() {
  const persona = await getViewerPersona();
  const canMessage = canPerform(persona, "plan.message");

  return (
    <Panes cols="lg:grid-cols-[320px_minmax(0,1fr)]">
      <ChatClient canMessage={canMessage} />
    </Panes>
  );
}
