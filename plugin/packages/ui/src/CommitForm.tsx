"use client";

/**
 * CommitForm — save button with optional commit-message textarea.
 *
 * Lifts the "git commit"-style affordance from
 * apps/meetings-config-admin (its commit-form component). The
 * message is metadata for the audit log (the framework's
 * ctx.auditor.createEvent({ meta: { message } }) records it).
 *
 * Component is presentation-only. The caller wires onSave to a
 * server action that takes (message, ops) and applies them via the
 * Mutator + emits an audit event.
 */
import { useCallback, useState, useTransition, type ReactNode } from "react";
import { Button } from "./primitives/Button.js";

export interface CommitFormProps {
  /** Number of pending changes — disables when 0. */
  readonly pendingCount: number;
  /** Save handler; receives the optional commit message. */
  readonly onSave: (message: string) => Promise<{ ok: boolean; error?: string }>;
  /** Placeholder text in the message field. */
  readonly placeholder?: string;
  /** Label on the submit button. Defaults to "Commit". */
  readonly buttonLabel?: string;
}

export function CommitForm(props: CommitFormProps): ReactNode {
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>): void => {
      e.preventDefault();
      setError(null);
      startTransition(async () => {
        const result = await props.onSave(message);
        if (result.ok) {
          setSavedAt(new Date().toISOString());
          setMessage("");
        } else {
          setError(result.error ?? "commit failed");
        }
      });
    },
    [message, props],
  );

  return (
    <form
      data-commit-form
      onSubmit={handleSubmit}
      style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
    >
      <label className="text-sm text-muted" >
        Commit message (optional)
      </label>
      <textarea
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
        }}
        placeholder={props.placeholder ?? "Describe what changed and why…"}
        rows={3}
        disabled={pending}
        data-commit-message
        style={{
          padding: "0.5rem",
          border: "1px solid var(--ui-hairline)",
          borderRadius: "0.25rem",
          fontFamily: "inherit",
          fontSize: "0.875rem",
        }}
      />
      <div className="flex items-center gap-2">
        <Button
          type="submit"
          disabled={props.pendingCount === 0}
          loading={pending}
          data-action="commit"
        >
          {`${props.buttonLabel ?? "Commit"} ${String(props.pendingCount)} change(s)`}
        </Button>
        {error !== null && (
          <span
            data-commit-error
            style={{ color: "var(--ui-danger-strong)", fontSize: "0.85rem" }}
          >
            ✗ {error}
          </span>
        )}
        {error === null && savedAt !== null && (
          <span
            data-commit-saved
            style={{ color: "var(--ui-info)", fontSize: "0.85rem" }}
          >
            ✓ committed
          </span>
        )}
      </div>
    </form>
  );
}
