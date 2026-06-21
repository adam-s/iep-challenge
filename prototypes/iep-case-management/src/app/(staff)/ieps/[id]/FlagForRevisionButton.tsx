"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * OBL-024 — inline "Flag for revision" verb on a goal card. SPED + RSP +
 * gen-ed teachers raise the flag from `/ieps/[id]`; the CM picks it up on
 * their home queue as an open revision-flag CareGapCard.
 *
 * The reason is captured inline (collapsible textarea) — no modal. We don't
 * fabricate a default reason; the API rejects anything under 3 chars so a
 * blank or one-word click is refused with a friendly inline message.
 */
export function FlagForRevisionButton({
  studentId,
  goalId,
}: {
  studentId: string;
  goalId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  function submit() {
    setError(null);
    if (reason.trim().length < 3) {
      setError("Add a short note on what's not working.");
      return;
    }
    startTransition(async () => {
      const res = await fetch(
        `/api/students/${studentId}/goals/${goalId}/flag-for-revision`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to flag");
        return;
      }
      setSubmitted(true);
      setOpen(false);
      router.refresh();
    });
  }

  if (submitted) {
    return (
      <span className="text-label text-status-ok-fg">✓ Flagged for revision</span>
    );
  }

  if (!open) {
    return (
      <Button
        variant="secondary"
        onClick={() => setOpen(true)}
        aria-label="Flag this goal for interim revision"
      >
        Flag for revision
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <textarea
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="What's not working? (e.g., 'plateaued at 60 WCPM for 6 weeks; current method isn't reaching the criterion')"
        className="w-full rounded-md border border-border-hairline bg-bg-default p-2 text-label text-fg-default"
        rows={3}
        maxLength={2000}
      />
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
      <div className="flex gap-2">
        <Button onClick={submit} disabled={pending}>
          {pending ? "Flagging…" : "Submit flag"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setOpen(false);
            setReason("");
            setError(null);
          }}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
