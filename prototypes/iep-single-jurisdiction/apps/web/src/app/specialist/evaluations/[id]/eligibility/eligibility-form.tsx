"use client";

import {
  ELIGIBILITY_FINDINGS,
  IDEA_CATEGORIES,
  type EligibilityFindingEntry,
  type EligibilityFindingKey,
  type IDEACategoryKey,
  composeOutcomeString,
  computeEligibilityDecision,
} from "@iep/domain/eligibility";
import { CheckCircle2, CircleHelp, XCircle } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import {
  recordEligibilityAction,
  type EligibilityActionState,
} from "./actions";

// Structured eligibility worksheet — three findings + IDEA category +
// optional rationale. The form composes the outcome string on submit
// so the existing recordEligibilityAction (which writes
// evaluations.eligibilityOutcome as text) keeps its narrow contract.

interface EligibilityFormProps {
  evaluationId: string;
  studentGivenName: string;
}

export function EligibilityForm({
  evaluationId,
  studentGivenName,
}: EligibilityFormProps) {
  const bound = recordEligibilityAction.bind(null, evaluationId);
  const [state, formAction, pending] = useActionState<
    EligibilityActionState,
    FormData
  >(bound, undefined);

  const [category, setCategory] = useState<IDEACategoryKey | "">("");
  const [findings, setFindings] = useState<
    Partial<Record<EligibilityFindingKey, EligibilityFindingEntry>>
  >({});
  const [rationale, setRationale] = useState("");

  const worksheet = { category: category || undefined, findings, rationale };
  const decision = useMemo(
    () => computeEligibilityDecision(worksheet),
    [worksheet],
  );
  const eligibilityOutcome = useMemo(
    () => composeOutcomeString(worksheet),
    [worksheet],
  );

  function patch(
    key: EligibilityFindingKey,
    change: Partial<EligibilityFindingEntry>,
  ) {
    setFindings((prev) => ({
      ...prev,
      [key]: { answer: "unknown", ...(prev[key] ?? {}), ...change },
    }));
  }

  const ready = decision !== "incomplete";

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <input type="hidden" name="evaluationId" value={evaluationId} />
      <input type="hidden" name="eligibilityOutcome" value={eligibilityOutcome} />

      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        Next step · 34 CFR §300.306(b)
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 15, color: "var(--shell-ink)" }}
      >
        Three findings, one decision.
      </h3>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Capture each finding for {studentGivenName} with brief evidence.
        The decision flows when all three line up — eligibility is found
        only when each finding is <em>yes</em>.
      </p>

      <ol className="mt-5 space-y-3">
        {ELIGIBILITY_FINDINGS.map((f, idx) => (
          <li key={f.key}>
            <FindingCard
              ordinal={idx + 1}
              prompt={f.prompt}
              citation={f.citation}
              entry={findings[f.key]}
              onChange={(c) => patch(f.key, c)}
              showCategory={f.key === "has_disability"}
              category={category}
              onCategoryChange={setCategory}
            />
          </li>
        ))}
      </ol>

      <DecisionPanel decision={decision} />

      <label htmlFor="rationale" className="mt-5 block">
        <span
          className="text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Committee rationale (optional)
        </span>
        <textarea
          id="rationale"
          rows={3}
          maxLength={1500}
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          className="mt-1.5 w-full rounded-md border bg-white px-3 py-2 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
          placeholder="Briefly note what the team weighed in the decision."
        />
      </label>

      <details
        className="mt-4 rounded-md border px-3 py-2"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <summary
          className="cursor-pointer text-[11px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Preview outcome text (what auditors will see)
        </summary>
        <pre
          className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {eligibilityOutcome}
        </pre>
      </details>

      <div className="mt-5 flex items-center justify-between gap-3">
        {state && !state.ok ? (
          <span className="text-xs font-medium" style={{ color: "#a13434" }}>
            Couldn&rsquo;t save: {state.error}
          </span>
        ) : pending ? (
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Saving…
          </span>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={pending || !ready}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Record eligibility"}
        </button>
      </div>
    </form>
  );
}

function FindingCard({
  ordinal,
  prompt,
  citation,
  entry,
  onChange,
  showCategory,
  category,
  onCategoryChange,
}: {
  ordinal: number;
  prompt: string;
  citation: string;
  entry: EligibilityFindingEntry | undefined;
  onChange: (change: Partial<EligibilityFindingEntry>) => void;
  showCategory: boolean;
  category: IDEACategoryKey | "";
  onCategoryChange: (k: IDEACategoryKey | "") => void;
}) {
  const answer = entry?.answer ?? "unknown";
  return (
    <section
      className="rounded-md border p-4"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "#ffffff",
      }}
    >
      <div className="flex items-baseline gap-3">
        <span
          className="font-mono text-xs tabular-nums"
          style={{ color: "var(--shell-muted)" }}
        >
          {ordinal}.
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            {prompt}
          </div>
          <div
            className="mt-0.5 text-[10px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {citation}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <AnswerChip
          label="Yes"
          tone="ok"
          active={answer === "yes"}
          onClick={() => onChange({ answer: "yes" })}
        />
        <AnswerChip
          label="No"
          tone="danger"
          active={answer === "no"}
          onClick={() => onChange({ answer: "no" })}
        />
        <AnswerChip
          label="Unknown"
          tone="muted"
          active={answer === "unknown"}
          onClick={() => onChange({ answer: "unknown" })}
        />
      </div>

      {showCategory && answer === "yes" ? (
        <label className="mt-3 block">
          <span
            className="text-[11px] uppercase tracking-[0.06em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Primary IDEA category (§300.8)
          </span>
          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value as IDEACategoryKey | "")}
            className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <option value="">— Select category —</option>
            {IDEA_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="mt-3 block">
        <span
          className="text-[11px] uppercase tracking-[0.06em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Evidence
        </span>
        <textarea
          rows={2}
          maxLength={1000}
          value={entry?.evidence ?? ""}
          onChange={(e) => onChange({ evidence: e.target.value })}
          className="mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          placeholder="Reference the FIE finding, observation, or assessment that supports this answer."
        />
      </label>
    </section>
  );
}

function AnswerChip({
  label,
  tone,
  active,
  onClick,
}: {
  label: string;
  tone: "ok" | "danger" | "muted";
  active: boolean;
  onClick: () => void;
}) {
  const palette = (() => {
    if (!active) {
      return { bg: "#ffffff", fg: "var(--shell-muted)" as string, border: "var(--shell-hairline)" as string };
    }
    switch (tone) {
      case "ok":
        return { bg: "#eaf7f0", fg: "#1f6b3a", border: "rgba(31,107,58,0.4)" };
      case "danger":
        return { bg: "#fdecea", fg: "#a8362f", border: "rgba(168,54,47,0.4)" };
      default:
        return { bg: "#eef0fb", fg: "var(--shell-accent)" as string, border: "rgba(94,106,210,0.4)" };
    }
  })();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="rounded-md border px-3 py-1 text-xs font-medium"
      style={{
        background: palette.bg,
        color: palette.fg,
        borderColor: palette.border,
      }}
    >
      {label}
    </button>
  );
}

function DecisionPanel({
  decision,
}: {
  decision: ReturnType<typeof computeEligibilityDecision>;
}) {
  const palette = (() => {
    switch (decision) {
      case "eligible":
        return { bg: "#eaf7f0", fg: "#1f6b3a", icon: <CheckCircle2 size={13} strokeWidth={2} />, label: "Eligible — all three findings answered yes" };
      case "not_eligible":
        return { bg: "#fdecea", fg: "#a8362f", icon: <XCircle size={13} strokeWidth={2} />, label: "Not eligible under IDEA" };
      default:
        return { bg: "#fbf3e0", fg: "#7a5a17", icon: <CircleHelp size={13} strokeWidth={2} />, label: "Incomplete — answer each finding to enable submit" };
    }
  })();
  return (
    <div
      className="mt-5 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium uppercase tracking-[0.06em]"
      style={{ background: palette.bg, color: palette.fg as string }}
    >
      {palette.icon}
      {palette.label}
    </div>
  );
}
