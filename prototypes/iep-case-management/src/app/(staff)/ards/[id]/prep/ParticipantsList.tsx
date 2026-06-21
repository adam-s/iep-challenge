"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PrReviewersList, type ReviewerRow } from "@/components/primitives";
import { Button } from "@/components/ui/button";
import { roleLabel, type RoleKind } from "@/lib/ard/required-roles";

export interface PrepParticipant {
  personId: string;
  displayName: string;
  resolvedRoleKind: RoleKind | null;
  excusedAt: string | null;
  excusedInputProvided: boolean | null;
  confirmedAt: string | null;
}

/** Candidate to add as a participant when a required role is missing. */
export interface RoleCandidate {
  personId: string;
  displayName: string;
  /** Why this person fits — e.g. "ELA 7B teacher" for a gen-ed candidate. */
  context?: string;
}

export interface MissingRoleHint {
  kind: RoleKind;
  candidates: RoleCandidate[];
}

/**
 * Interactive participant list for /ards/[id]/prep. Lists current
 * invitees with per-row "Excuse with input" action; surfaces an
 * "Add gen-ed teacher" / etc. picker for any required role that has no
 * candidate on the roster yet. All writes POST to /api/ards/[id]/*.
 */
export function ParticipantsList({
  meetingId,
  participants,
  missingRoleHints,
}: {
  meetingId: string;
  participants: PrepParticipant[];
  missingRoleHints: MissingRoleHint[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [excusalDraftFor, setExcusalDraftFor] = useState<string | null>(null);
  const [excusalText, setExcusalText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const rows: ReviewerRow[] = participants.map((p) => {
    const excused = p.excusedAt && p.excusedInputProvided;
    return {
      name: p.displayName,
      roleLabel: p.resolvedRoleKind ? roleLabel(p.resolvedRoleKind) : undefined,
      status: excused
        ? "approved"
        : p.confirmedAt
          ? "acknowledged"
          : "pending",
      detail: excused
        ? "Excused · written input on file"
        : p.confirmedAt
          ? "Confirmed attendance"
          : "Awaiting RSVP",
      actionNode: excused ? null : (
        <ExcusalButton
          personId={p.personId}
          onClick={() => {
            setExcusalDraftFor(p.personId);
            setExcusalText("");
            setError(null);
          }}
        />
      ),
    };
  });

  function submitExcusal() {
    if (!excusalDraftFor) return;
    setError(null);
    const personId = excusalDraftFor;
    const writtenInput = excusalText.trim();
    if (writtenInput.length === 0) {
      setError("Written input is required for excusal.");
      return;
    }
    startTransition(async () => {
      const res = await fetch(`/api/ards/${meetingId}/excusal`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ personId, writtenInput }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to record excusal");
        return;
      }
      setExcusalDraftFor(null);
      setExcusalText("");
      router.refresh();
    });
  }

  function addParticipant(personId: string) {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ards/${meetingId}/participants`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ personId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to add participant");
        return;
      }
      router.refresh();
    });
  }

  return (
    <section aria-label="Invitees" className="space-y-3">
      <h2 className="text-title font-heading text-fg-default">Invitees</h2>
      {participants.length === 0 ? (
        <p className="rounded-md border border-dashed border-border-hairline bg-bg-surface-muted px-3 py-2 text-label text-fg-muted">
          No participants on the roster yet.
        </p>
      ) : (
        <PrReviewersList rows={rows} heading="Participants" />
      )}
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}

      {/* Excusal draft */}
      {excusalDraftFor ? (
        <div className="space-y-2 rounded-md border border-border-hairline bg-bg-surface p-3">
          <p className="text-label font-medium text-fg-default">
            Record written excusal for{" "}
            {participants.find((p) => p.personId === excusalDraftFor)?.displayName ?? "participant"}
          </p>
          <textarea
            rows={3}
            value={excusalText}
            onChange={(e) => setExcusalText(e.target.value)}
            placeholder="Written input — what the excused member would have said about the student's progress in their area."
            className="w-full rounded-md border border-border-hairline bg-bg-surface-muted px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          />
          <div className="flex items-center gap-2">
            <Button onClick={submitExcusal} disabled={pending}>
              {pending ? "Recording…" : "Record excusal"}
            </Button>
            <Button
              onClick={() => {
                setExcusalDraftFor(null);
                setExcusalText("");
                setError(null);
              }}
              variant="ghost"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {/* Missing-role hints */}
      {missingRoleHints.length > 0 ? (
        <div className="space-y-3 rounded-md border border-status-warning-border bg-status-warning-surface p-3">
          <p className="text-label font-medium text-status-warning-fg">
            §300.321 required roles still missing:
          </p>
          {missingRoleHints.map((hint) => (
            <div key={hint.kind} className="space-y-1.5">
              <p className="text-label font-medium text-fg-default">
                {roleLabel(hint.kind)}
              </p>
              {hint.candidates.length === 0 ? (
                <p className="text-label text-fg-muted">
                  No on-staff candidate found.
                </p>
              ) : (
                <ul className="space-y-1">
                  {hint.candidates.map((c) => (
                    <li
                      key={c.personId}
                      className="flex items-center justify-between gap-3 rounded-md border border-border-hairline bg-bg-surface px-3 py-2"
                    >
                      <span className="text-label text-fg-default">
                        <span className="font-medium">{c.displayName}</span>
                        {c.context ? (
                          <span className="ml-2 text-fg-muted">
                            · {c.context}
                          </span>
                        ) : null}
                      </span>
                      <Button
                        onClick={() => addParticipant(c.personId)}
                        disabled={pending}
                      >
                        Add to ARD
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ExcusalButton({
  personId,
  onClick,
}: {
  personId: string;
  onClick: () => void;
}) {
  return (
    <Button
      onClick={onClick}
      variant="ghost"
      aria-label={`Excuse ${personId} with written input`}
    >
      Excuse with input
    </Button>
  );
}
