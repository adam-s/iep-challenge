"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { getWidget } from "@iep/widgets/registry";
import { createGoalFormAction, type GoalFormState } from "@/lib/actions";

export type TemplateOption = {
  id: string;
  name: string;
  kinds: string[];
};

// Unit-aware guidance for the target input. Percent is entered as a
// whole number (80, not 0.8) and normalized server-side.
const TARGET_HINTS: Record<string, { placeholder: string; hint: string }> = {
  percent: { placeholder: "80", hint: "Enter 80 for 80%." },
  count: { placeholder: "8", hint: "Count per session, e.g. 8 correct." },
  minutes: { placeholder: "15", hint: "Minutes per session." },
  rate: { placeholder: "2", hint: "Occurrences per minute." },
  steps_independent: {
    placeholder: "6",
    hint: "Steps completed independently.",
  },
};

export function GoalForm({
  studentId,
  templates,
  presetTemplate,
  today,
  oneYear,
}: {
  studentId: string;
  templates: TemplateOption[];
  presetTemplate?: string;
  today: string;
  oneYear: string;
}) {
  const [state, formAction, pending] = useActionState<GoalFormState, FormData>(
    createGoalFormAction.bind(null, studentId),
    { error: null },
  );
  const [criterionType, setCriterionType] = useState("percent");
  const [templateId, setTemplateId] = useState(presetTemplate ?? "");
  const selected = templates.find((t) => t.id === templateId) ?? null;
  const target = TARGET_HINTS[criterionType] ?? TARGET_HINTS.percent!;

  if (templates.length === 0) {
    return (
      <div
        className="rounded-lg border bg-white p-5 text-sm"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <p style={{ color: "var(--shell-ink)", fontWeight: 500 }}>
          You need a template before you can create a goal.
        </p>
        <p className="pt-1" style={{ color: "var(--shell-muted)" }}>
          A template is the form you capture data on — counters, trial
          grids, timers. Create one (or clone an example) and come back.
        </p>
        <Link
          href="/library"
          className="mt-3 inline-block rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Open the template library
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="rounded-lg border bg-white p-5 space-y-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Field label="Template" required>
        <select
          name="templateId"
          required
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          className="block w-full bg-white text-sm outline-none"
          style={selectStyle}
        >
          <option value="">— Pick a template —</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.kinds.length} widget{t.kinds.length === 1 ? "" : "s"})
            </option>
          ))}
        </select>
        {selected ? <TemplatePreview kinds={selected.kinds} /> : null}
      </Field>
      <Field label="Goal name" required>
        <Input name="name" required placeholder="e.g. Identify letter sounds A–F" />
      </Field>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="Criterion type" required>
          <select
            name="criterionType"
            required
            value={criterionType}
            onChange={(e) => setCriterionType(e.target.value)}
            className="block w-full bg-white text-sm outline-none"
            style={selectStyle}
          >
            <option value="percent">Percent</option>
            <option value="count">Count</option>
            <option value="minutes">Minutes</option>
            <option value="rate">Rate (per min)</option>
            <option value="steps_independent">Steps independent</option>
          </select>
        </Field>
        <Field label="Target value" required hint={target.hint}>
          <Input
            name="criterionTarget"
            required
            type="number"
            step="0.01"
            min="0"
            placeholder={target.placeholder}
          />
        </Field>
        <Field label="Consecutive sessions" required hint="Sessions at target to call the goal met.">
          <Input
            name="criterionConsecutive"
            required
            type="number"
            min="1"
            step="1"
            defaultValue="3"
          />
        </Field>
      </div>
      <Field label="Baseline mean (optional)" hint="If known — used to draw the aim line.">
        <Input
          name="baselineMean"
          type="number"
          step="0.01"
          placeholder={criterionType === "percent" ? "e.g. 40 for 40%" : "e.g. 3"}
        />
      </Field>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="IEP start date" required>
          <Input name="iepStartDate" required type="date" defaultValue={today} />
        </Field>
        <Field label="IEP end date" required>
          <Input name="iepEndDate" required type="date" defaultValue={oneYear} />
        </Field>
      </div>
      {state.error ? (
        <p
          role="alert"
          className="rounded-md px-3 py-2 text-sm"
          style={{
            color: "#8a342a",
            background: "rgba(196,86,74,0.08)",
            border: "1px solid rgba(196,86,74,0.32)",
          }}
        >
          {state.error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-2">
        <Link
          href={`/students/${studentId}`}
          className="rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)", opacity: pending ? 0.6 : 1 }}
        >
          {pending ? "Creating…" : "Create goal"}
        </button>
      </div>
    </form>
  );
}

function TemplatePreview({ kinds }: { kinds: string[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {kinds.map((kind, i) => (
        <li
          key={`${kind}-${i}`}
          className="rounded border px-2 py-0.5 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
            background: "#fafafc",
          }}
        >
          {getWidget(kind)?.label ?? kind}
        </li>
      ))}
      {kinds.length === 0 ? (
        <li className="text-xs" style={{ color: "var(--shell-muted)" }}>
          This template has no widgets yet — add some in the builder first.
        </li>
      ) : null}
    </ul>
  );
}

const selectStyle: React.CSSProperties = {
  color: "var(--shell-ink)",
  padding: "8px 10px",
  border: "1px solid var(--shell-hairline)",
  borderRadius: 6,
};

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span
        className="block pb-1 text-[10px] font-medium uppercase tracking-[0.12em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
        {required ? " *" : ""}
      </span>
      {children}
      {hint ? (
        <span className="block pt-1 text-xs" style={{ color: "var(--shell-muted)" }}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className="block w-full bg-white text-sm outline-none"
      style={{
        color: "var(--shell-ink)",
        padding: "8px 10px",
        border: "1px solid var(--shell-hairline)",
        borderRadius: 6,
      }}
    />
  );
}
