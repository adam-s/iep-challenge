"use client";

import {
  type HarmfulEffectItem,
  isItemSpecific,
  type LREHarmfulEffectsState,
} from "@iep/domain/lre";
import { SavedIndicator } from "@iep/ui";
import { Plus, Trash2 } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import {
  type LREActionState,
  upsertLREHarmfulEffectsAction,
} from "./actions";

interface CategoryDescriptor {
  key: string;
  label: string;
  helper: string;
}

interface LREHarmfulEffectsFormProps {
  iepId: string;
  studentId: string;
  studentCategories: CategoryDescriptor[];
  serviceCategories: CategoryDescriptor[];
  initial: LREHarmfulEffectsState | null;
}

type SideKey = "studentEffects" | "serviceQualityEffects";

export function LREHarmfulEffectsForm({
  iepId,
  studentId,
  studentCategories,
  serviceCategories,
  initial,
}: LREHarmfulEffectsFormProps) {
  const bound = upsertLREHarmfulEffectsAction.bind(null, iepId, studentId);
  const [state, formAction, pending] = useActionState<LREActionState, FormData>(
    bound,
    undefined,
  );

  const [settingConsidered, setSettingConsidered] = useState(
    initial?.settingConsidered ?? "",
  );
  const [mitigationsConsidered, setMitigationsConsidered] = useState(
    initial?.mitigationsConsidered ?? "",
  );
  const [studentEffects, setStudentEffects] = useState<HarmfulEffectItem[]>(
    initial?.studentEffects ?? [],
  );
  const [serviceEffects, setServiceEffects] = useState<HarmfulEffectItem[]>(
    initial?.serviceQualityEffects ?? [],
  );

  const payloadJson = useMemo(
    () =>
      JSON.stringify({
        settingConsidered: settingConsidered.trim() || undefined,
        mitigationsConsidered: mitigationsConsidered.trim() || undefined,
        studentEffects,
        serviceQualityEffects: serviceEffects,
      }),
    [settingConsidered, mitigationsConsidered, studentEffects, serviceEffects],
  );

  function patchItem(
    side: SideKey,
    index: number,
    change: Partial<HarmfulEffectItem>,
  ) {
    const setter = side === "studentEffects" ? setStudentEffects : setServiceEffects;
    const current = side === "studentEffects" ? studentEffects : serviceEffects;
    setter(current.map((it, i) => (i === index ? { ...it, ...change } : it)));
  }

  function addItem(side: SideKey, kind: string) {
    const setter = side === "studentEffects" ? setStudentEffects : setServiceEffects;
    const current = side === "studentEffects" ? studentEffects : serviceEffects;
    setter([...current, { kind, description: "" }]);
  }

  function removeItem(side: SideKey, index: number) {
    const setter = side === "studentEffects" ? setStudentEffects : setServiceEffects;
    const current = side === "studentEffects" ? studentEffects : serviceEffects;
    setter(current.filter((_, i) => i !== index));
  }

  return (
    <form action={formAction} className="mt-6 space-y-5">
      <input type="hidden" name="iepId" value={iepId} />
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="payloadJson" value={payloadJson} />

      <Card label="Setting being considered" eyebrow="Step 1 · Context">
        <p
          className="mt-1 max-w-prose text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          Name the more-restrictive placement under consideration so the
          analysis is anchored to it (e.g., "pull-out math 4×/week 30 min
          in resource room").
        </p>
        <input
          name="settingConsidered"
          type="text"
          value={settingConsidered}
          onChange={(e) => setSettingConsidered(e.target.value)}
          maxLength={500}
          className="mt-3 w-full rounded-md border bg-white px-3 py-2 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
        />
      </Card>

      <EffectsCard
        title="Potentially harmful effects on the student"
        eyebrow="Step 2a · §300.116(d)(1)"
        items={studentEffects}
        categories={studentCategories}
        onAdd={(k) => addItem("studentEffects", k)}
        onPatch={(i, c) => patchItem("studentEffects", i, c)}
        onRemove={(i) => removeItem("studentEffects", i)}
      />

      <EffectsCard
        title="Potentially harmful effects on the quality of services"
        eyebrow="Step 2b · §300.116(d)(2)"
        items={serviceEffects}
        categories={serviceCategories}
        onAdd={(k) => addItem("serviceQualityEffects", k)}
        onPatch={(i, c) => patchItem("serviceQualityEffects", i, c)}
        onRemove={(i) => removeItem("serviceQualityEffects", i)}
      />

      <Card label="Mitigations considered (optional)" eyebrow="Step 3 · Counterweights">
        <p
          className="mt-1 max-w-prose text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          Note what the team considered to offset the harmful effects
          (e.g., "lunch + recess in gen-ed cafeteria; push-in for science;
          weekly gen-ed/special-ed teacher coordination").
        </p>
        <textarea
          name="mitigationsConsidered"
          rows={3}
          value={mitigationsConsidered}
          onChange={(e) => setMitigationsConsidered(e.target.value)}
          className="mt-3 w-full rounded-md border bg-white px-3 py-2 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
        />
      </Card>

      <div className="flex items-center justify-between gap-3">
        <FormFeedback state={state} pending={pending} />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--shell-accent)" }}
        >
          {pending ? "Saving…" : "Save analysis"}
        </button>
      </div>
    </form>
  );
}

function Card({
  eyebrow,
  label,
  children,
}: {
  eyebrow: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        {eyebrow}
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 14, color: "var(--shell-ink)" }}
      >
        {label}
      </h3>
      {children}
    </section>
  );
}

function EffectsCard({
  title,
  eyebrow,
  items,
  categories,
  onAdd,
  onPatch,
  onRemove,
}: {
  title: string;
  eyebrow: string;
  items: HarmfulEffectItem[];
  categories: CategoryDescriptor[];
  onAdd: (kind: string) => void;
  onPatch: (index: number, change: Partial<HarmfulEffectItem>) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        {eyebrow}
      </div>
      <h3
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 14, color: "var(--shell-ink)" }}
      >
        {title}
      </h3>

      {items.length === 0 ? (
        <p
          className="mt-2 text-xs italic"
          style={{ color: "var(--shell-muted)" }}
        >
          No effects recorded — at least one specific effect is required.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item, i) => (
            <li
              key={i}
              className="rounded-md border p-3"
              style={{
                borderColor: isItemSpecific(item)
                  ? "rgba(31,107,58,0.32)"
                  : "rgba(122,90,23,0.32)",
                background: isItemSpecific(item) ? "#f5fbf7" : "#fdf9ec",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <select
                  value={item.kind}
                  onChange={(e) => onPatch(i, { kind: e.target.value })}
                  className="rounded-md border bg-white px-2 py-1 text-xs"
                  style={{
                    borderColor: "var(--shell-hairline)",
                    color: "var(--shell-ink)",
                  }}
                >
                  {categories.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                  <option value="other">Other (use description)</option>
                </select>
                <button
                  type="button"
                  onClick={() => onRemove(i)}
                  className="inline-flex items-center gap-1 text-xs"
                  style={{ color: "#a13434" }}
                  aria-label="Remove effect"
                >
                  <Trash2 size={11} strokeWidth={1.75} />
                  Remove
                </button>
              </div>
              <textarea
                name={`description_${i}`}
                rows={2}
                value={item.description}
                onChange={(e) => onPatch(i, { description: e.target.value })}
                placeholder="Describe the specific effect discussed (≥ 12 characters)…"
                className="mt-2 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
                style={{
                  borderColor: "var(--shell-hairline)",
                  color: "var(--shell-ink)",
                }}
              />
            </li>
          ))}
        </ul>
      )}

      <CategoryQuickAdd categories={categories} onAdd={onAdd} />
    </section>
  );
}

function CategoryQuickAdd({
  categories,
  onAdd,
}: {
  categories: CategoryDescriptor[];
  onAdd: (kind: string) => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {categories.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onAdd(c.key)}
          title={c.helper}
          className="inline-flex items-center gap-1 rounded-md border bg-white px-2.5 py-1 text-[11px]"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-accent)",
          }}
        >
          <Plus size={10} strokeWidth={2} />
          {c.label}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onAdd("other")}
        className="inline-flex items-center gap-1 rounded-md border bg-white px-2.5 py-1 text-[11px]"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        <Plus size={10} strokeWidth={2} />
        Other
      </button>
    </div>
  );
}

function FormFeedback({
  state,
  pending,
}: {
  state: LREActionState;
  pending: boolean;
}) {
  if (pending) {
    return (
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Saving…
      </span>
    );
  }
  if (!state) return <span />;
  if (state.ok) {
    return <SavedIndicator label={`Saved ${state.savedAt.slice(11, 16)}Z.`} />;
  }
  return (
    <span className="text-xs font-medium" style={{ color: "#a13434" }}>
      {state.error}
    </span>
  );
}
