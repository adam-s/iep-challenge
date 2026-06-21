"use client";

/**
 * ReachConsensusButton — client-side action seam for iter 14's
 * "reach consensus → auto-draft PWN" flow.
 *
 * Renders on the notes page once at least one decision has been
 * recorded. Clicking fires meetings.reachConsensus, which (a)
 * advances the ARD state machine consensus → reconciled, and (b)
 * triggers the auto-draft of a PWN from the meeting's decisions
 * grouped by topic chip. Page refresh shows the new PWN row on
 * the /pwn sub-route + a "Notice ready to send" banner on the
 * notes page if iter-15 wires that.
 *
 * Persona-aware: ConversationPage only mounts this for case_manager /
 * special_ed_teacher / administrator personas. The action itself
 * is CASE_MANAGES-gated so a wrong-persona POST still denies.
 */
import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, useServerAction } from "@plugin/ui";
import { reachConsensusActionRef } from "../apiRefs.js";

interface Props {
  readonly meetingId: string;
  readonly decisionCount: number;
}

export function ReachConsensusButton({
  meetingId,
  decisionCount,
}: Props): React.ReactElement {
  const reachConsensus = useServerAction(reachConsensusActionRef);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = useCallback((): void => {
    setError(null);
    startTransition(async () => {
      const result = await reachConsensus({ meetingId });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }, [meetingId, reachConsensus, router]);

  return (
    <section
      data-reach-consensus
      className="rounded-md border p-4"
      style={{
        borderColor: "var(--ui-accent-soft-border)",
        background: "var(--ui-accent-soft)",
      }}
    >
      <h2
        className="mb-2 text-xs font-semibold uppercase tracking-eyebrow text-accent"
        
      >
        Reach consensus
      </h2>
      <p className="mb-3 text-sm text-ink" >
        {decisionCount === 1
          ? "1 decision recorded."
          : `${String(decisionCount)} decisions recorded.`}{" "}
        When the team is aligned, marking consensus locks the
        meeting's reconciled state and auto-drafts a Prior Written
        Notice from the decisions above. The draft is editable on
        the PWN tab before sending.
      </p>
      {error !== null && (
        <p
          data-reach-consensus-error
          className="mb-3 text-xs text-danger"
          
        >
          {error}
        </p>
      )}
      <Button
        type="button"
        onClick={submit}
        disabled={pending}
        variant="solid"
      >
        {pending ? "Reaching consensus…" : "Reach consensus + auto-draft PWN"}
      </Button>
    </section>
  );
}
