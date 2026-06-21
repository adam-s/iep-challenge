"use client";

/**
 * DecisionComposer — client-side write surface for collab notes.
 *
 * Renders three input groups, top → bottom:
 *   1. Topic chip picker (proposed action / explanation / etc.)
 *   2. Factor chip group (§300.324(a)(2) special factors). Selecting
 *      a factor tags the decision AND fires `considerFactor` for
 *      that factor — the legal-floor "consideration recorded" event
 *      thus lands ALONGSIDE the team's substantive reasoning, not
 *      as a separate checkbox-theatre tab. This is the rebuild
 *      replacement for the deleted /factors page.
 *   3. Free-text body + Record button.
 *
 * Fires `recordDecision` first; on success, fires `considerFactor`
 * for each selected factor in parallel. Errors from the factor
 * writes don't surface as form errors (the decision already
 * landed); they're logged via the realtime audit channel.
 *
 * Persona awareness is upstream — ConversationPage only mounts this
 * component for personas with potential write access. The action
 * itself is CASE_MANAGES-gated, so a clicked-through call that
 * lacks the edge still denies (and the error surfaces here).
 */
import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Field,
  FormError,
  TextArea,
  useServerAction,
} from "@plugin/ui";
import {
  considerFactorActionRef,
  recordDecisionActionRef,
} from "../apiRefs.js";

interface Props {
  readonly meetingId: string;
}

const TOPICS: readonly { id: string; label: string }[] = [
  { id: "proposed action", label: "Proposed action" },
  { id: "explanation", label: "Explanation" },
  { id: "other options", label: "Other options considered" },
  { id: "team note", label: "Team note" },
];

/**
 * §300.324(a)(2) special factors. The IEP team must consider these
 * before finalizing. Tagging a decision with one or more factors
 * marks each as considered.
 */
const FACTORS: readonly { id: string; label: string }[] = [
  { id: "communication", label: "Communication" },
  { id: "behavior", label: "Behavior" },
  { id: "limited_english", label: "Limited English" },
  { id: "blind_visual", label: "Blind / visual" },
  { id: "deaf_hoh", label: "Deaf / HoH" },
  { id: "assistive_tech", label: "Assistive tech" },
];

export function DecisionComposer({ meetingId }: Props): React.ReactElement {
  const recordDecision = useServerAction(recordDecisionActionRef);
  const considerFactor = useServerAction(considerFactorActionRef);
  const router = useRouter();
  const [body, setBody] = useState("");
  const [topic, setTopic] = useState<string | null>(null);
  const [factors, setFactors] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggleFactor = (id: string): void => {
    setFactors((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const submit = useCallback((): void => {
    const trimmed = body.trim();
    if (trimmed.length === 0) {
      setError("Decision body can't be empty.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await recordDecision({
        meetingId,
        body: trimmed,
        ...(topic !== null ? { topic } : {}),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Mark each selected factor "considered" in parallel. Failures
      // here don't roll back the decision — the decision is the
      // primary artifact; factor flags are derivative metadata.
      await Promise.all(
        [...factors].map((factorId) =>
          considerFactor({ meetingId, factorId, considered: true }),
        ),
      );
      setBody("");
      setTopic(null);
      setFactors(new Set());
      router.refresh();
    });
  }, [body, topic, factors, meetingId, recordDecision, considerFactor, router]);

  return (
    <section
      data-decision-composer
      className="rounded-md border p-4"
      style={{
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-surface)",
      }}
    >
      <h2
        className="mb-3 text-xs font-semibold uppercase tracking-eyebrow text-muted"
        
      >
        Record a decision
      </h2>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {TOPICS.map((t) => {
          const selected = topic === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-topic-chip={t.id}
              data-selected={selected ? "true" : "false"}
              onClick={() => setTopic(selected ? null : t.id)}
              disabled={pending}
              className="rounded px-2 py-1 text-label font-medium transition-colors"
              style={{
                background: selected
                  ? "var(--ui-accent-soft)"
                  : "var(--ui-canvas-soft)",
                color: selected ? "var(--ui-accent)" : "var(--ui-muted)",
                border: selected
                  ? "1px solid var(--ui-accent-soft-border)"
                  : "1px solid var(--ui-hairline)",
                fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
                cursor: pending ? "wait" : "pointer",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div className="mb-3">
        <div className="mb-1 text-label uppercase tracking-eyebrow font-semibold text-muted">
          Factor considered
          <span className="ml-1.5 text-subtle normal-case tracking-normal font-normal">
            optional — tags this decision against §300.324(a)(2) factors
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FACTORS.map((f) => {
            const selected = factors.has(f.id);
            return (
              <button
                key={f.id}
                type="button"
                data-factor-chip={f.id}
                data-selected={selected ? "true" : "false"}
                onClick={() => toggleFactor(f.id)}
                disabled={pending}
                className="rounded px-2 py-1 text-label font-medium transition-colors"
                style={{
                  background: selected
                    ? "var(--ui-accent-soft)"
                    : "var(--ui-canvas-soft)",
                  color: selected ? "var(--ui-accent)" : "var(--ui-muted)",
                  border: selected
                    ? "1px solid var(--ui-accent-soft-border)"
                    : "1px solid var(--ui-hairline)",
                  cursor: pending ? "wait" : "pointer",
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>
      <Field label="Decision summary" required>
        <TextArea
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What did the team decide? (Markdown-ish bullets are fine.)"
          rows={3}
          disabled={pending}
          data-decision-body
        />
      </Field>
      {error !== null && (
        <div className="mt-2" data-decision-error>
          <FormError error={error} />
        </div>
      )}
      <div className="mt-3 flex items-center justify-end gap-2">
        <span
          className="text-xs text-subtle"
          
        >
          {topic !== null ? (
            <>
              Topic:{" "}
              <span
                style={{
                  fontFamily:
                    "var(--font-geist-mono), ui-monospace, monospace",
                }}
              >
                {topic}
              </span>
            </>
          ) : (
            "No topic (decisions without a topic are still captured)"
          )}
        </span>
        <Button
          type="button"
          onClick={submit}
          disabled={pending || body.trim().length === 0}
          variant="solid"
        >
          {pending ? "Recording…" : "Record"}
        </Button>
      </div>
    </section>
  );
}
