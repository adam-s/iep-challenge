"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChecksPanel,
  PrCreationShell,
  ReviewerCard,
} from "@/components/primitives";
import { validatePwn, spanishMandatoryRouting } from "@/lib/pwn";
import { prefillFromObligation } from "@/lib/pwn/prefill";
import { EvaluationBasisPicker } from "./EvaluationBasisPicker";
import { OptionsConsideredPicker } from "./OptionsConsideredPicker";
import { GlobeIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PwnLaunchContext {
  studentId: string;
  studentName: string;
  parentLanguage: string;
  triggerEvent:
    | "propose_initiate"
    | "propose_change"
    | "refuse_initiate"
    | "refuse_change";
  triggerScope:
    | "identification"
    | "evaluation"
    | "placement"
    | "fape_provision";
  reviewerName?: string;
  /** Obligation kind from `?obligation=` query — used to pre-fill defaults. */
  prefillObligation?: string;
}

type EvalRow = { kind: string; reference: string; reviewedAt: string };
type OptionRow = { option: string; reasonRejected: string };
type Draft = {
  actionDescription: string;
  rationale: string;
  evaluationBasis: EvalRow[];
  proceduralSafeguardsStatement: string;
  parentAssistanceSources: string;
  optionsConsidered: OptionRow[];
  otherRelevantFactors: string;
};

const TRIGGER_LABEL: Record<PwnLaunchContext["triggerEvent"], string> = {
  propose_initiate: "Propose to initiate",
  propose_change: "Propose to change",
  refuse_initiate: "Refuse to initiate",
  refuse_change: "Refuse to change",
};
const SCOPE_LABEL: Record<PwnLaunchContext["triggerScope"], string> = {
  identification: "Identification",
  evaluation: "Evaluation",
  placement: "Placement",
  fape_provision: "FAPE provision",
};

const SECTION_TO_FIELD: Array<{
  label: string;
  field: keyof Draft;
}> = [
  { label: "Action described", field: "actionDescription" },
  { label: "Rationale", field: "rationale" },
  { label: "Evaluation basis (≥1)", field: "evaluationBasis" },
  { label: "Procedural safeguards stmt", field: "proceduralSafeguardsStatement" },
  { label: "Parent assistance sources", field: "parentAssistanceSources" },
  { label: "Options considered (≥1)", field: "optionsConsidered" },
  { label: "Other relevant factors", field: "otherRelevantFactors" },
];

/**
 * `preview` is set when the page wanted to drive the drafter from a
 * student id but couldn't — either the id is stale (post-reseed link),
 * the student isn't in the persona's caseload, or `?student=` was
 * omitted entirely. The drafter still renders so the obligation prefill
 * is visible; submission is disabled at the bottom (no student to
 * attach the PWN to).
 */
export interface PwnDrafterPreview {
  reason: "no-student" | "stale-student-id" | "rights-blocked";
  obligation?: string;
}

export function PwnDrafter({
  ctx,
  preview,
}: {
  ctx: PwnLaunchContext | null;
  preview?: PwnDrafterPreview;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Bake the obligation into the storage key so different launch points get
  // independent autosave slots — annual-review prefill shouldn't trample an
  // in-flight placement-change draft for the same student.
  const previewObligation = preview?.obligation ?? "manual";
  const storageKey = ctx
    ? `pwn-draft:${ctx.studentId}:${ctx.triggerEvent}:${ctx.triggerScope}:${ctx.prefillObligation ?? "manual"}`
    : `pwn-draft:preview:${previewObligation}`;

  const initialDraft: Draft = useMemo(() => {
    const prefill = prefillFromObligation(
      ctx?.prefillObligation ?? preview?.obligation,
    );
    return {
      actionDescription: prefill?.actionDescription ?? "",
      rationale: prefill?.rationale ?? "",
      evaluationBasis:
        prefill?.evaluationBasis && prefill.evaluationBasis.length > 0
          ? prefill.evaluationBasis
          : [{ kind: "", reference: "", reviewedAt: "" }],
      proceduralSafeguardsStatement:
        "A copy of the procedural safeguards notice is attached.",
      parentAssistanceSources:
        "The campus parent-support coordinator can help you understand this notice. Contact your child's school for an appointment.",
      optionsConsidered:
        prefill?.optionsConsidered && prefill.optionsConsidered.length > 0
          ? prefill.optionsConsidered
          : [{ option: "", reasonRejected: "" }],
      otherRelevantFactors: "",
    };
  }, [ctx?.prefillObligation, preview?.obligation]);

  const [draft, setDraft] = useState<Draft>(initialDraft);

  // Hydrate from localStorage once.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setDraft(JSON.parse(raw) as Draft);
    } catch {
      // localStorage unavailable; ignore.
    }
  }, [storageKey]);

  // Autosave.
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, [draft, storageKey]);

  // Live §300.503(b) validation. Build the full PwnDraft shape that the
  // engine validator expects, even when launch context is missing.
  const fullDraft = {
    triggerEvent: ctx?.triggerEvent ?? "propose_change",
    triggerScope: ctx?.triggerScope ?? "fape_provision",
    parentLanguage: ctx?.parentLanguage ?? "en",
    ...draft,
  } as const;
  const validation = validatePwn(fullDraft);
  const fieldOk: Record<keyof Draft, boolean> = {
    actionDescription: nonEmpty(draft.actionDescription),
    rationale: nonEmpty(draft.rationale),
    evaluationBasis:
      draft.evaluationBasis.some(
        (e) => nonEmpty(e.kind) && nonEmpty(e.reference),
      ) || false,
    proceduralSafeguardsStatement: nonEmpty(draft.proceduralSafeguardsStatement),
    parentAssistanceSources: nonEmpty(draft.parentAssistanceSources),
    optionsConsidered:
      draft.optionsConsidered.some(
        (o) => nonEmpty(o.option) && nonEmpty(o.reasonRejected),
      ) || false,
    otherRelevantFactors: nonEmpty(draft.otherRelevantFactors),
  };
  const passing = Object.values(fieldOk).filter(Boolean).length;
  const allPassing = validation.ok;

  const langRouting = ctx
    ? spanishMandatoryRouting(ctx.parentLanguage)
    : { recordLanguage: "en", deliveryLanguages: ["en"], requiresTranslation: false };

  function update<K extends keyof Draft>(field: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [field]: value }));
  }

  async function submit() {
    if (!ctx) {
      setSubmitError("Open this drafter from a student to submit.");
      return;
    }
    if (!allPassing) {
      setSubmitError("All 7 §300.503(b) fields must be complete first.");
      return;
    }
    setSubmitError(null);
    startTransition(async () => {
      const res = await fetch("/api/pwn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "draft",
          studentId: ctx.studentId,
          triggerEvent: ctx.triggerEvent,
          triggerScope: ctx.triggerScope,
          ...draft,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSubmitError(body.error ?? `Submit failed (HTTP ${res.status})`);
        return;
      }
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      router.push(`/students/${ctx.studentId}`);
      router.refresh();
    });
  }

  const checksItems = SECTION_TO_FIELD.map((s) => ({
    label: s.label,
    ok: fieldOk[s.field],
  }));

  return (
    <PrCreationShell
      title={
        ctx
          ? `Draft a Prior Written Notice for ${ctx.studentName}`
          : "Draft a Prior Written Notice (preview)"
      }
      subtitle={
        ctx
          ? `${TRIGGER_LABEL[ctx.triggerEvent]} · ${SCOPE_LABEL[ctx.triggerScope]}`
          : "Open from a student to bind this draft to a real notice."
      }
      sidebar={
        <>
          <ChecksPanel total={7} passing={passing} items={checksItems} />
          <ReviewerCard
            name={ctx?.reviewerName}
            roleLabel="Administrator signature required"
            status="awaiting"
          />
          {langRouting.requiresTranslation ? (
            <section className="flex items-start gap-2 rounded-md border border-status-info-border bg-status-info-surface p-3">
              <GlobeIcon
                className="mt-0.5 size-4 shrink-0 text-status-info-fg"
                aria-hidden
              />
              <div className="text-label text-status-info-fg">
                <p className="font-medium">
                  {ctx?.parentLanguage === "es"
                    ? "Spanish translation required."
                    : "Native-language translation required."}
                </p>
                <p>
                  Notice will be delivered in {langRouting.deliveryLanguages.join(" + ")}{ctx?.parentLanguage === "es" ? " + English (record)" : ""}.
                </p>
              </div>
            </section>
          ) : null}
        </>
      }
      statusBox={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body text-fg-muted">
            {allPassing
              ? "Ready to submit to administrator for signature."
              : `${passing} of 7 §300.503(b) checks passing — finish the remaining ${7 - passing} to submit.`}
          </p>
          <div className="flex items-center gap-2">
            {submitError ? (
              <p className="text-label text-status-overdue-fg">{submitError}</p>
            ) : null}
            <button
              type="button"
              onClick={submit}
              disabled={!allPassing || pending || !ctx}
              className={cn(
                "rounded-md px-4 py-2 text-body font-medium transition-colors",
                allPassing && !pending && ctx
                  ? "bg-fg-default text-bg-canvas hover:opacity-90"
                  : "cursor-not-allowed bg-bg-surface-muted text-fg-muted",
              )}
            >
              {pending ? "Submitting…" : "Submit for signature"}
            </button>
          </div>
        </div>
      }
    >
      {preview ? <PreviewBanner preview={preview} /> : null}
      <Field
        label="§300.503(b)(1) · Action described"
        hint="What is the LEA proposing or refusing? Plain language, one paragraph."
        ok={fieldOk.actionDescription}
      >
        <textarea
          rows={3}
          className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          value={draft.actionDescription}
          onChange={(e) => update("actionDescription", e.target.value)}
        />
      </Field>

      <Field
        label="§300.503(b)(2) · Rationale"
        hint="Why is the LEA proposing or refusing this action?"
        ok={fieldOk.rationale}
      >
        <textarea
          rows={3}
          className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          value={draft.rationale}
          onChange={(e) => update("rationale", e.target.value)}
        />
      </Field>

      <Field
        label="§300.503(b)(3) · Evaluation basis"
        hint="At least one evaluation, record, or report. Add more rows as needed."
        ok={fieldOk.evaluationBasis}
      >
        <div className="space-y-2">
          <EvaluationBasisPicker
            selectedKinds={draft.evaluationBasis.map((r) => r.kind)}
            onAdd={(pick) => {
              const emptyIdx = draft.evaluationBasis.findIndex(
                (r) => !r.kind && !r.reference,
              );
              if (emptyIdx !== -1) {
                update(
                  "evaluationBasis",
                  draft.evaluationBasis.map((r, j) =>
                    j === emptyIdx
                      ? {
                          kind: pick.kind,
                          reference: pick.reference,
                          reviewedAt: "",
                        }
                      : r,
                  ),
                );
              } else {
                update("evaluationBasis", [
                  ...draft.evaluationBasis,
                  { kind: pick.kind, reference: pick.reference, reviewedAt: "" },
                ]);
              }
            }}
          />
          {draft.evaluationBasis.map((row, i) => (
            <div
              key={i}
              className="grid gap-2 rounded-md border border-border-hairline bg-bg-surface p-3 sm:grid-cols-[1fr_2fr_8rem_2.5rem]"
            >
              <input
                placeholder="Kind (e.g. WJ-IV)"
                className="rounded border border-border-hairline bg-bg-canvas px-2 py-1 text-label text-fg-default"
                value={row.kind}
                onChange={(e) =>
                  update(
                    "evaluationBasis",
                    draft.evaluationBasis.map((r, j) =>
                      j === i ? { ...r, kind: e.target.value } : r,
                    ),
                  )
                }
              />
              <input
                placeholder="Reference (e.g. Report dated Mar 14, 2025)"
                className="rounded border border-border-hairline bg-bg-canvas px-2 py-1 text-label text-fg-default"
                value={row.reference}
                onChange={(e) =>
                  update(
                    "evaluationBasis",
                    draft.evaluationBasis.map((r, j) =>
                      j === i ? { ...r, reference: e.target.value } : r,
                    ),
                  )
                }
              />
              <input
                type="date"
                className="rounded border border-border-hairline bg-bg-canvas px-2 py-1 text-label text-fg-default"
                value={row.reviewedAt}
                onChange={(e) =>
                  update(
                    "evaluationBasis",
                    draft.evaluationBasis.map((r, j) =>
                      j === i ? { ...r, reviewedAt: e.target.value } : r,
                    ),
                  )
                }
              />
              <button
                type="button"
                aria-label="Remove row"
                onClick={() =>
                  update(
                    "evaluationBasis",
                    draft.evaluationBasis.filter((_, j) => j !== i),
                  )
                }
                className="rounded p-1 text-fg-subtle hover:bg-bg-surface-muted hover:text-fg-default"
              >
                <Trash2Icon className="size-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              update("evaluationBasis", [
                ...draft.evaluationBasis,
                { kind: "", reference: "", reviewedAt: "" },
              ])
            }
            className="inline-flex items-center gap-1 text-label font-medium text-status-info-fg hover:underline"
          >
            <PlusIcon className="size-3.5" /> Add another
          </button>
        </div>
      </Field>

      <Field
        label="§300.503(b)(4) · Procedural safeguards statement"
        hint="Statement that parent has procedural safeguards. Standard language is pre-filled."
        ok={fieldOk.proceduralSafeguardsStatement}
      >
        <textarea
          rows={2}
          className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          value={draft.proceduralSafeguardsStatement}
          onChange={(e) =>
            update("proceduralSafeguardsStatement", e.target.value)
          }
        />
      </Field>

      <Field
        label="§300.503(b)(5) · Parent assistance sources"
        hint="Where the parent can get help understanding this notice."
        ok={fieldOk.parentAssistanceSources}
      >
        <textarea
          rows={2}
          className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          value={draft.parentAssistanceSources}
          onChange={(e) => update("parentAssistanceSources", e.target.value)}
        />
      </Field>

      <Field
        label="§300.503(b)(6) · Options considered"
        hint="Other options considered and why each was rejected. At least one row."
        ok={fieldOk.optionsConsidered}
      >
        <div className="space-y-2">
          <OptionsConsideredPicker
            selectedOptions={draft.optionsConsidered.map((r) => r.option)}
            onAdd={(pick) => {
              const emptyIdx = draft.optionsConsidered.findIndex(
                (r) => !r.option && !r.reasonRejected,
              );
              if (emptyIdx !== -1) {
                update(
                  "optionsConsidered",
                  draft.optionsConsidered.map((r, j) =>
                    j === emptyIdx ? pick : r,
                  ),
                );
              } else {
                update("optionsConsidered", [
                  ...draft.optionsConsidered,
                  pick,
                ]);
              }
            }}
          />
          {draft.optionsConsidered.map((row, i) => (
            <div
              key={i}
              className="grid gap-2 rounded-md border border-border-hairline bg-bg-surface p-3 sm:grid-cols-[1fr_2fr_2.5rem]"
            >
              <input
                placeholder="Option"
                className="rounded border border-border-hairline bg-bg-canvas px-2 py-1 text-label text-fg-default"
                value={row.option}
                onChange={(e) =>
                  update(
                    "optionsConsidered",
                    draft.optionsConsidered.map((r, j) =>
                      j === i ? { ...r, option: e.target.value } : r,
                    ),
                  )
                }
              />
              <input
                placeholder="Reason rejected"
                className="rounded border border-border-hairline bg-bg-canvas px-2 py-1 text-label text-fg-default"
                value={row.reasonRejected}
                onChange={(e) =>
                  update(
                    "optionsConsidered",
                    draft.optionsConsidered.map((r, j) =>
                      j === i ? { ...r, reasonRejected: e.target.value } : r,
                    ),
                  )
                }
              />
              <button
                type="button"
                aria-label="Remove row"
                onClick={() =>
                  update(
                    "optionsConsidered",
                    draft.optionsConsidered.filter((_, j) => j !== i),
                  )
                }
                className="rounded p-1 text-fg-subtle hover:bg-bg-surface-muted hover:text-fg-default"
              >
                <Trash2Icon className="size-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              update("optionsConsidered", [
                ...draft.optionsConsidered,
                { option: "", reasonRejected: "" },
              ])
            }
            className="inline-flex items-center gap-1 text-label font-medium text-status-info-fg hover:underline"
          >
            <PlusIcon className="size-3.5" /> Add another
          </button>
        </div>
      </Field>

      <Field
        label="§300.503(b)(7) · Other relevant factors"
        hint="Anything else the LEA considered."
        ok={fieldOk.otherRelevantFactors}
      >
        <textarea
          rows={2}
          className="w-full rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-body text-fg-default focus:outline-none focus:ring-2 focus:ring-ring-focus"
          value={draft.otherRelevantFactors}
          onChange={(e) => update("otherRelevantFactors", e.target.value)}
        />
      </Field>
    </PrCreationShell>
  );
}

function PreviewBanner({ preview }: { preview: PwnDrafterPreview }) {
  const message =
    preview.reason === "no-student"
      ? "No student is attached to this draft yet. Open a Draft PWN action from a student to bind it."
      : preview.reason === "rights-blocked"
        ? "That student isn't on your caseload right now. Drafting in preview — submission is disabled until you open from your own queue."
        : "We couldn't find that student. The link may be from a previous session. Drafting in preview — submission is disabled.";
  return (
    <section
      role="status"
      className="flex items-start justify-between gap-3 rounded-md border border-status-warning-border bg-status-warning-surface px-3 py-2 text-label text-status-warning-fg"
    >
      <span>{message}</span>
      <Link href="/" className="font-medium underline hover:no-underline">
        Return home
      </Link>
    </section>
  );
}

function Field({
  label,
  hint,
  ok,
  children,
}: {
  label: string;
  hint?: string;
  ok: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-1.5">
      <div className="flex items-baseline gap-2">
        <h2
          className={cn(
            "text-label font-medium",
            ok ? "text-fg-default" : "text-fg-muted",
          )}
        >
          {label}
        </h2>
        <span
          aria-hidden
          className={cn(
            "size-1.5 rounded-full",
            ok ? "bg-status-ok" : "bg-status-overdue",
          )}
        />
      </div>
      {hint ? <p className="text-label text-fg-subtle">{hint}</p> : null}
      {children}
    </section>
  );
}

function nonEmpty(s: string | undefined | null): boolean {
  return typeof s === "string" && s.trim().length > 0;
}
