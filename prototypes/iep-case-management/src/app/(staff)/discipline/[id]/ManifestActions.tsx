"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function ManifestActions({
  mdrId,
  canSign,
}: {
  mdrId: string;
  canSign: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [signOpen, setSignOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [outcome, setOutcome] = useState<"no_manifestation" | "yes_manifestation">(
    "no_manifestation",
  );
  const [rationale, setRationale] = useState("");
  const [fbaConducted, setFbaConducted] = useState(false);
  const [bipReviewed, setBipReviewed] = useState(false);
  const [note, setNote] = useState("");

  function sign() {
    if (rationale.trim().length < 20) {
      setError("Rationale must be at least 20 characters.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/discipline/${mdrId}/manifest`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "sign",
          outcome,
          rationale: rationale.trim(),
          fbaConducted,
          bipReviewed,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? `Couldn't sign (HTTP ${res.status})`);
        return;
      }
      router.push("/");
      router.refresh();
    });
  }

  function returnWithNote() {
    if (note.trim().length < 8) {
      setError("Return note must be at least 8 characters.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/discipline/${mdrId}/manifest`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "return", note: note.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? `Couldn't return (HTTP ${res.status})`);
        return;
      }
      router.push(canSign ? "/" : "/discipline");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2">
        {canSign ? (
          <button
            type="button"
            onClick={() => {
              setSignOpen((v) => !v);
              setReturnOpen(false);
            }}
            disabled={pending}
            className={cn(
              "flex-1 rounded-md px-4 py-3 text-body font-medium transition-colors",
              pending
                ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
                : "bg-fg-default text-bg-canvas hover:opacity-90",
            )}
          >
            {signOpen ? "Hide signing panel" : "Sign manifestation"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setReturnOpen((v) => !v);
            setSignOpen(false);
          }}
          disabled={pending}
          className={cn(
            "flex-1 rounded-md border border-border-default px-4 py-3 text-body font-medium transition-colors",
            "bg-bg-surface text-fg-default hover:bg-bg-surface-muted",
          )}
        >
          Return with note
        </button>
      </div>

      {signOpen && canSign ? (
        <div className="space-y-3 rounded-md border border-border-hairline bg-bg-surface-sunk p-4">
          <fieldset className="space-y-2">
            <legend className="text-label font-medium text-fg-default">
              Outcome
            </legend>
            <label className="flex items-start gap-2 text-body text-fg-default">
              <input
                type="radio"
                name="outcome"
                value="no_manifestation"
                checked={outcome === "no_manifestation"}
                onChange={() => setOutcome("no_manifestation")}
                className="mt-1"
              />
              <span>
                <span className="font-medium">No manifestation</span> — conduct
                was not caused by, or a direct result of, the disability, and not
                a direct result of failure to implement the IEP. Student is
                subject to standard code-of-conduct consequences.
              </span>
            </label>
            <label className="flex items-start gap-2 text-body text-fg-default">
              <input
                type="radio"
                name="outcome"
                value="yes_manifestation"
                checked={outcome === "yes_manifestation"}
                onChange={() => setOutcome("yes_manifestation")}
                className="mt-1"
              />
              <span>
                <span className="font-medium">Yes — manifestation</span> —
                triggers §300.530(f): FBA + BIP review + return to placement.
              </span>
            </label>
          </fieldset>

          <label
            htmlFor="rationale"
            className="block text-label font-medium text-fg-default"
          >
            Rationale (20+ characters; what evidence supports this finding?)
          </label>
          <textarea
            id="rationale"
            rows={5}
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
            placeholder="ARD team reviewed eligibility, behavior support plan, service delivery records, and incident facts. The conduct…"
          />

          <div
            className={cn(
              "rounded-md border p-3 text-label",
              outcome === "yes_manifestation"
                ? "border-status-warning-border bg-status-warning-surface text-status-warning-fg"
                : "border-border-hairline bg-bg-surface text-fg-muted",
            )}
          >
            {outcome === "yes_manifestation"
              ? "Because this records a manifestation, confirm FBA and BIP follow-up before signing or leave them unchecked so the next task remains visible."
              : "For a no-manifestation outcome, use the checkboxes only if the team still completed FBA/BIP work during the review."}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
            <label className="inline-flex items-center gap-2 text-body text-fg-default">
              <input
                type="checkbox"
                checked={fbaConducted}
                onChange={(e) => setFbaConducted(e.target.checked)}
              />
              FBA conducted
            </label>
            <label className="inline-flex items-center gap-2 text-body text-fg-default">
              <input
                type="checkbox"
                checked={bipReviewed}
                onChange={(e) => setBipReviewed(e.target.checked)}
              />
              BIP reviewed / revised
            </label>
          </div>

          <button
            type="button"
            onClick={sign}
            disabled={pending}
            className={cn(
              "rounded-md px-4 py-2 text-body font-medium",
              pending
                ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
                : "bg-fg-default text-bg-canvas hover:opacity-90",
            )}
          >
            {pending
              ? "Recording…"
              : `Sign as ${outcome === "yes_manifestation" ? "yes — manifestation" : "no manifestation"}`}
          </button>
        </div>
      ) : null}

      {returnOpen ? (
        <div className="space-y-2 rounded-md border border-border-hairline bg-bg-surface-sunk p-3">
          <label
            htmlFor="return-note"
            className="block text-label font-medium text-fg-default"
          >
            What needs to change before signing? (8+ characters)
          </label>
          <textarea
            id="return-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
            placeholder="Need updated discipline log + service-delivery records."
          />
          <button
            type="button"
            onClick={returnWithNote}
            disabled={pending}
            className={cn(
              "rounded-md px-3 py-1.5 text-label font-medium",
              pending
                ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
                : "bg-status-warning-fg text-bg-canvas hover:opacity-90",
            )}
          >
            Send back to case manager
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="text-label text-status-overdue-fg">{error}</p>
      ) : null}
    </div>
  );
}
