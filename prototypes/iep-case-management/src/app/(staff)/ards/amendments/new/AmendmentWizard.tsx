"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChecksPanel, PrCreationShell } from "@/components/primitives";
import { cn } from "@/lib/utils";
import {
  AMENDMENT_FIELD_KINDS,
  fieldKindLabel,
  isGreenZone,
  pwnScopeFor,
  validateAmendmentScope,
  type AmendmentFieldKind,
} from "@/lib/ard/amendment-scope";

export function AmendmentWizard({
  studentId,
  studentName,
  iepVersionId,
  iepVersionLabel,
}: {
  studentId: string;
  studentName: string;
  iepVersionId: string;
  iepVersionLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fieldKind, setFieldKind] = useState<AmendmentFieldKind>("service_location");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const result = useMemo(
    () => validateAmendmentScope({ iepVersionId, fieldKind, description }),
    [iepVersionId, fieldKind, description],
  );
  const passing = result.checks.filter((c) => c.ok).length;
  const pwnScope = pwnScopeFor(fieldKind);
  const kindIsGreen = isGreenZone(fieldKind);

  function submit() {
    if (!result.ok) return;
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/ards/amendments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "create",
          studentId,
          iepVersionId,
          fieldKind,
          description: description.trim(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.reason ?? body.error ?? `Couldn't submit (HTTP ${res.status})`);
        return;
      }
      const body = await res.json();
      const params = new URLSearchParams({
        student: body.pwnHandoff.studentId,
        trigger: body.pwnHandoff.trigger,
        scope: body.pwnHandoff.scope,
      });
      router.push(`/pwn/new?${params.toString()}`);
      router.refresh();
    });
  }

  return (
    <PrCreationShell
      title={`Amend ${studentName}'s IEP without a meeting`}
      subtitle={`§300.324(a)(4) — agreed-upon changes that don't require an ARD. Working from ${iepVersionLabel}.`}
      sidebar={
        <>
          <ChecksPanel
            total={result.checks.length}
            passing={passing}
            items={result.checks.map((c) => ({ label: c.label, ok: c.ok }))}
          />
          {!kindIsGreen ? (
            <div className="rounded-md border border-status-warning-border bg-status-warning-surface p-3 text-label text-status-warning-fg">
              <p className="font-medium">Red-zone field</p>
              <p className="mt-1">
                {fieldKindLabel(fieldKind)} can't be amended without an ARD.{" "}
                <Link href="/ards" className="underline">
                  Open the ARD list
                </Link>{" "}
                to schedule one instead.
              </p>
            </div>
          ) : null}
          <p className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-label text-fg-muted">
            On submit, you'll land on a fresh PWN with{" "}
            <span className="font-medium text-fg-default">propose_change</span> ·{" "}
            <span className="font-medium text-fg-default">{pwnScope}</span>{" "}
            pre-filled.
          </p>
        </>
      }
      statusBox={
        <StatusBox
          ok={result.ok}
          pending={pending}
          onSubmit={submit}
          kindIsGreen={kindIsGreen}
          error={error}
        />
      }
    >
      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-title font-heading text-fg-default">
          Which field is changing?
        </h2>
        <p className="text-label text-fg-muted">
          Pick the closest match. Red-zone fields (annual goals, eligibility,
          placement, anything that needs fresh parent consent) require a full
          ARD and will be refused.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {AMENDMENT_FIELD_KINDS.map((k) => {
            const selected = k === fieldKind;
            const green = isGreenZone(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => setFieldKind(k)}
                className={cn(
                  "flex items-start gap-2 rounded-md border px-3 py-2 text-left text-label transition-colors",
                  selected
                    ? "border-fg-default bg-bg-surface-muted"
                    : "border-border-hairline bg-bg-surface hover:bg-bg-surface-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-1 size-2 shrink-0 rounded-full",
                    green ? "bg-status-ok" : "bg-status-overdue",
                  )}
                />
                <span className="flex-1">
                  <span className="block font-medium text-fg-default">
                    {fieldKindLabel(k)}
                  </span>
                  <span className="block text-fg-muted">
                    {green ? "Amendable without a meeting" : "Requires ARD"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border-hairline bg-bg-surface p-4">
        <h2 className="text-title font-heading text-fg-default">
          Describe the change
        </h2>
        <p className="text-label text-fg-muted">
          What's changing and why? The text below becomes the
          ardDecisions narrative and is summarized in the PWN draft.
        </p>
        <textarea
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Move pull-out OT from Room 12 to Room 14 starting Monday — same minutes, same provider, scheduling-conflict fix."
          className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
        />
        <p className="text-label text-fg-subtle">
          {description.trim().length} characters · 20+ required.
        </p>
      </section>
    </PrCreationShell>
  );
}

function StatusBox({
  ok,
  pending,
  onSubmit,
  kindIsGreen,
  error,
}: {
  ok: boolean;
  pending: boolean;
  onSubmit: () => void;
  kindIsGreen: boolean;
  error: string | null;
}) {
  let headline: string;
  if (!kindIsGreen) {
    headline = "Annual goals, eligibility, placement, and consent-requiring changes need an ARD.";
  } else if (!ok) {
    headline = "A check is still failing.";
  } else {
    headline = "Ready to record the amendment and draft the PWN.";
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-body text-fg-default">{headline}</span>
      <div className="flex items-center gap-3">
        {error ? (
          <span className="text-label text-status-overdue-fg">{error}</span>
        ) : null}
        <button
          type="button"
          onClick={onSubmit}
          disabled={!ok || pending}
          className={cn(
            "rounded-md px-4 py-2 text-body font-medium transition-colors",
            !ok || pending
              ? "cursor-not-allowed bg-bg-surface-muted text-fg-muted"
              : "bg-fg-default text-bg-canvas hover:opacity-90",
          )}
        >
          {pending ? "Recording…" : "Submit and draft PWN →"}
        </button>
      </div>
    </div>
  );
}
