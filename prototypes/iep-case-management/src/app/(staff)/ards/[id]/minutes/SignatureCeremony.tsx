"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PrReviewersList, type ReviewerRow } from "@/components/primitives";
import { Button } from "@/components/ui/button";
import { roleLabel, type RoleKind } from "@/lib/ard/required-roles";

export interface CeremonyParticipant {
  personId: string;
  displayName: string;
  resolvedRoleKind: RoleKind | null;
  signatureAt: string | null;
  agreement: "agreed" | "disagreed" | "abstained" | null;
  excusedAt: string | null;
  excusedInputProvided: boolean | null;
}

/**
 * OBL-037 per-member signature ceremony. Each required participant signs
 * with an agreement posture before the meeting can transition to
 * "decisions recorded." Excused-with-input rows are pre-marked covered
 * and don't need a signature row.
 *
 * The acting persona signs only for themselves — this is a
 * self-attestation, not the case-manager checking off boxes for others.
 */
export function SignatureCeremony({
  meetingId,
  participants,
  actingPersonId,
  recordingGate,
}: {
  meetingId: string;
  participants: CeremonyParticipant[];
  actingPersonId: string;
  recordingGate: { ok: boolean; reason?: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function sign(agreement: "agreed" | "disagreed" | "abstained") {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ards/${meetingId}/sign`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ agreement }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.reason ?? body.error ?? "failed to record signature");
        return;
      }
      router.refresh();
    });
  }

  const rows: ReviewerRow[] = participants.map((p) => {
    const excused = p.excusedAt && p.excusedInputProvided;
    const signed = p.signatureAt != null;
    const isYou = p.personId === actingPersonId;
    return {
      name: isYou ? `${p.displayName} (you)` : p.displayName,
      roleLabel: p.resolvedRoleKind ? roleLabel(p.resolvedRoleKind) : undefined,
      status: excused
        ? "approved"
        : signed
          ? p.agreement === "agreed"
            ? "approved"
            : p.agreement === "disagreed"
              ? "changes_requested"
              : "acknowledged"
          : "pending",
      detail: excused
        ? "Excused · written input on file"
        : signed
          ? `Signed · ${p.agreement ?? "no posture"}`
          : isYou
            ? "Sign below"
            : "Awaiting signature",
    };
  });

  const youParticipant = participants.find((p) => p.personId === actingPersonId);
  const alreadySigned = !!youParticipant?.signatureAt;
  const onRoster = !!youParticipant;

  return (
    <section
      aria-label="Signature ceremony"
      className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4"
    >
      <div>
        <h2 className="text-title font-heading text-fg-default">
          Per-member signatures
        </h2>
        <p className="mt-1 text-label text-fg-muted">
          OBL-037 — every required role must sign with an agreement posture
          (or be excused with written input on file) before decisions can be
          recorded.
        </p>
      </div>
      <PrReviewersList rows={rows} heading="Roster" />
      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
      {onRoster && !alreadySigned ? (
        <div className="space-y-2 rounded-md border border-border-hairline bg-bg-surface-muted p-3">
          <p className="text-label font-medium text-fg-default">
            Sign for yourself, {youParticipant.displayName}.
          </p>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => sign("agreed")}
              disabled={pending}
              aria-label="Agree and sign"
            >
              Agree
            </Button>
            <Button
              onClick={() => sign("disagreed")}
              variant="ghost"
              disabled={pending}
              aria-label="Disagree and sign"
            >
              Disagree
            </Button>
            <Button
              onClick={() => sign("abstained")}
              variant="ghost"
              disabled={pending}
              aria-label="Abstain"
            >
              Abstain
            </Button>
          </div>
        </div>
      ) : null}
      <div
        className={
          recordingGate.ok
            ? "rounded-md border border-status-ok-border bg-status-ok-surface p-3 text-label text-status-ok-fg"
            : "rounded-md border border-status-warning-border bg-status-warning-surface p-3 text-label text-status-warning-fg"
        }
      >
        {recordingGate.ok
          ? "All required roles signed or excused — recording can proceed."
          : `Recording blocked · ${recordingGate.reason ?? "missing signature/excusal"}`}
      </div>
    </section>
  );
}
