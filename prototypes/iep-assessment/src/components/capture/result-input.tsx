"use client";

import type {
  EpisodeDetail,
  ResultInputState,
  StepDetail,
  TrialDetail,
} from "./types";
import type { PromptLevel } from "@/lib/measurement";
import { PROMPT_LEVELS } from "@/lib/measurement";
import { cn } from "@/lib/utils";

const INTERVAL_METHODS = ["MTS", "WI", "PI"] as const;
const INTERVAL_METHOD_LABELS: Record<"MTS" | "WI" | "PI", string> = {
  MTS: "Momentary",
  WI: "Whole",
  PI: "Partial",
};

// Polymorphic result input — renders the right inputs for the active goal's
// measurementType. Result type is dictated by the goal, so the user never
// chooses a unit at the moment of capture (per IRIS / research-doc UX rules).

export function ResultInput({
  result,
  onChange,
}: {
  result: ResultInputState;
  onChange: (next: ResultInputState) => void;
}) {
  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        4. Result
      </h2>
      <div className="rounded-lg border border-border bg-card px-3 py-3 text-sm">
        {result.kind === "trial" || result.kind === "percent" ? (
          <TrialsInputs
            correct={result.trialsCorrect}
            total={result.trialsTotal}
            trials={result.trials}
            onCorrectChange={(v) =>
              onChange({ ...result, trialsCorrect: v })
            }
            onTotalChange={(v) => onChange({ ...result, trialsTotal: v })}
            onTrialsChange={(trials) => {
              const correct = trials.filter((t) => t.correct).length;
              onChange({
                ...result,
                trials,
                trialsCorrect: correct,
                trialsTotal: trials.length,
              });
            }}
          />
        ) : null}
        {result.kind === "frequency" ? (
          <NumberInput
            label="Count"
            value={result.count}
            min={0}
            onChange={(v) => onChange({ ...result, count: v })}
          />
        ) : null}
        {result.kind === "duration" ? (
          <DurationInput
            seconds={result.seconds}
            episodes={result.episodes}
            onSecondsChange={(v) => onChange({ ...result, seconds: v })}
            onEpisodesChange={(episodes) => {
              const total = episodes.reduce((sum, e) => {
                const start = new Date(e.startedAt).getTime();
                const end = new Date(e.endedAt).getTime();
                if (Number.isFinite(start) && Number.isFinite(end) && end > start)
                  return sum + Math.round((end - start) / 1000);
                return sum;
              }, 0);
              onChange({ ...result, episodes, seconds: total || result.seconds });
            }}
          />
        ) : null}
        {result.kind === "rate" ? (
          <div className="space-y-2">
            <NumberInput
              label="Count"
              value={result.count}
              min={0}
              onChange={(v) => onChange({ ...result, count: v })}
            />
            <NumberInput
              label="Minutes"
              value={result.minutes}
              min={0.1}
              step={0.1}
              onChange={(v) =>
                onChange({ ...result, minutes: Math.max(0.1, v) })
              }
            />
            <div className="text-xs text-muted-foreground">
              Rate: {(result.count / Math.max(result.minutes, 0.1)).toFixed(2)}{" "}
              / min
            </div>
          </div>
        ) : null}
        {result.kind === "rubric" ? (
          <RubricInput
            level={result.level}
            max={result.max}
            steps={result.steps ?? []}
            onLevelChange={(v) => onChange({ ...result, level: v })}
            onStepsChange={(steps) => onChange({ ...result, steps })}
          />
        ) : null}
        {result.kind === "interval" ? (
          <IntervalInput
            method={result.method}
            observationLengthMin={result.observationLengthMin}
            cells={result.cells}
            onMethodChange={(method) => onChange({ ...result, method })}
            onObservationLengthChange={(observationLengthMin) =>
              onChange({ ...result, observationLengthMin })
            }
            onToggleCell={(index) => {
              const cells = result.cells.map((c) =>
                c.index === index ? { ...c, observed: !c.observed } : c,
              );
              const observed = cells.filter((c) => c.observed).length;
              onChange({ ...result, cells, observed });
            }}
          />
        ) : null}
      </div>
    </section>
  );
}

function IntervalInput({
  method,
  observationLengthMin,
  cells,
  onMethodChange,
  onObservationLengthChange,
  onToggleCell,
}: {
  method: "MTS" | "WI" | "PI";
  observationLengthMin: number;
  cells: Array<{ index: number; observed: boolean }>;
  onMethodChange: (m: "MTS" | "WI" | "PI") => void;
  onObservationLengthChange: (n: number) => void;
  onToggleCell: (index: number) => void;
}) {
  const intervalMin =
    cells.length > 0
      ? +(observationLengthMin / cells.length).toFixed(2)
      : 0;
  const observed = cells.filter((c) => c.observed).length;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {INTERVAL_METHODS.map((m) => {
          const active = method === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onMethodChange(m)}
              title={`${m} — ${INTERVAL_METHOD_LABELS[m]} interval recording`}
              className={cn(
                "rounded-lg border px-2 py-2 text-sm transition",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-muted",
              )}
            >
              <div className="font-semibold">{m}</div>
              <div className="text-[0.65rem] opacity-70">
                {INTERVAL_METHOD_LABELS[m]}
              </div>
            </button>
          );
        })}
      </div>
      <NumberInput
        label="Observation length (min)"
        value={observationLengthMin}
        min={1}
        onChange={onObservationLengthChange}
      />
      <div className="text-xs text-muted-foreground">
        Each interval = {intervalMin} min ({cells.length} intervals total)
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {cells.map((c) => {
          const active = c.observed;
          return (
            <button
              key={c.index}
              type="button"
              onClick={() => onToggleCell(c.index)}
              className={cn(
                "rounded-md border py-2 text-sm font-mono transition",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-muted",
              )}
            >
              {active ? "+" : "−"}
            </button>
          );
        })}
      </div>
      <div className="text-xs text-muted-foreground">
        {observed} / {cells.length} intervals observed
      </div>
    </div>
  );
}

function TrialsInputs({
  correct,
  total,
  trials,
  onCorrectChange,
  onTotalChange,
  onTrialsChange,
}: {
  correct: number;
  total: number;
  trials?: TrialDetail[];
  onCorrectChange: (v: number) => void;
  onTotalChange: (v: number) => void;
  onTrialsChange: (trials: TrialDetail[]) => void;
}) {
  const pct = total > 0 ? (correct / total) * 100 : 0;
  const detailOpen = !!trials && trials.length > 0;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <NumberInput
          label="Correct"
          value={correct}
          min={0}
          onChange={(v) => onCorrectChange(Math.min(v, total))}
        />
        <NumberInput
          label="Total"
          value={total}
          min={1}
          // Clamp `correct` down too: lowering total below the current
          // `correct` would otherwise leave a stale trialsCorrect > trialsTotal
          // state that fails Zod validation only at save time.
          onChange={(v) => {
            onTotalChange(v);
            if (correct > v) onCorrectChange(v);
            // Resize the per-trial array if the user is in detail mode.
            if (trials) {
              const next = [...trials];
              while (next.length < v) next.push({ correct: false });
              while (next.length > v) next.pop();
              onTrialsChange(next);
            }
          }}
        />
      </div>
      <div className="text-xs text-muted-foreground">
        {pct.toFixed(1)}% correct
      </div>

      <details
        open={detailOpen}
        className="rounded-md border border-border bg-muted/30 px-3 py-2"
      >
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Per-trial detail{" "}
          <span className="ml-1 text-[0.65rem] text-muted-foreground/80">
            (optional — tap each trial to record + or −)
          </span>
        </summary>
        <div className="mt-2 space-y-2">
          {!trials ? (
            <button
              type="button"
              onClick={() => {
                onTrialsChange(
                  Array.from({ length: total }, (_, i) => ({
                    correct: i < correct,
                  })),
                );
              }}
              className="rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-muted"
            >
              Start per-trial entry (uses current Correct/Total as defaults)
            </button>
          ) : (
            <>
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {trials.map((t, i) => (
                  <button
                    key={i}
                    type="button"
                    title={`Trial ${i + 1}`}
                    onClick={() => {
                      const next = trials.map((x, idx) =>
                        idx === i ? { ...x, correct: !x.correct } : x,
                      );
                      onTrialsChange(next);
                    }}
                    className={cn(
                      "rounded-md border py-2 text-sm font-mono transition",
                      t.correct
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background hover:bg-muted",
                    )}
                  >
                    {t.correct ? "+" : "−"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onTrialsChange([])}
                className="text-[0.65rem] text-muted-foreground underline"
              >
                Clear per-trial detail
              </button>
            </>
          )}
        </div>
      </details>
    </div>
  );
}

function RubricInput({
  level,
  max,
  steps,
  onLevelChange,
  onStepsChange,
}: {
  level: number;
  max: number;
  steps: StepDetail[];
  onLevelChange: (v: number) => void;
  onStepsChange: (s: StepDetail[]) => void;
}) {
  return (
    <div className="space-y-3">
      <RubricButtons level={level} max={max} onSelect={onLevelChange} />
      <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Steps
          </div>
          <button
            type="button"
            onClick={() =>
              onStepsChange([
                ...steps,
                { name: "", promptLevel: "independent" },
              ])
            }
            className="rounded border border-border bg-background px-2 py-0.5 text-[0.7rem] hover:bg-muted"
          >
            + Add step
          </button>
        </div>
        <ul className="flex flex-col gap-1.5">
          {steps.map((s, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-5 text-right text-xs text-muted-foreground">
                {i + 1}.
              </span>
              <input
                type="text"
                value={s.name}
                placeholder={`Step ${i + 1}`}
                onChange={(e) => {
                  const next = steps.map((x, idx) =>
                    idx === i ? { ...x, name: e.target.value } : x,
                  );
                  onStepsChange(next);
                }}
                className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs"
              />
              <PromptLevelSelect
                value={s.promptLevel}
                onChange={(promptLevel) => {
                  const next = steps.map((x, idx) =>
                    idx === i ? { ...x, promptLevel } : x,
                  );
                  onStepsChange(next);
                }}
              />
              <button
                type="button"
                title="Remove step"
                onClick={() => onStepsChange(steps.filter((_, idx) => idx !== i))}
                className="rounded border border-border bg-background px-1.5 text-xs text-muted-foreground hover:bg-muted"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[0.65rem] text-muted-foreground">
          Step names + support codes flow into the printed Texas Task Analysis form.
        </p>
      </div>
    </div>
  );
}

function PromptLevelSelect({
  value,
  onChange,
}: {
  value: PromptLevel;
  onChange: (v: PromptLevel) => void;
}) {
  // 5-letter Texas codes (I/V/G/M/P) shown in a compact native select so
  // the row stays one-line on phone-sized capture screens.
  const codeMap: Record<PromptLevel, string> = {
    independent: "I",
    verbal: "V",
    gestural: "G",
    model: "M",
    partial_physical: "P (partial)",
    full_physical: "P (full)",
  };
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as PromptLevel)}
      className="rounded-md border border-border bg-background px-1.5 py-1 text-xs"
      title="Support code"
    >
      {PROMPT_LEVELS.map((lvl) => (
        <option key={lvl} value={lvl}>
          {codeMap[lvl]}
        </option>
      ))}
    </select>
  );
}

function DurationInput({
  seconds,
  episodes,
  onSecondsChange,
  onEpisodesChange,
}: {
  seconds: number;
  episodes?: EpisodeDetail[];
  onSecondsChange: (v: number) => void;
  onEpisodesChange: (e: EpisodeDetail[]) => void;
}) {
  const detailOpen = !!episodes && episodes.length > 0;
  return (
    <div className="space-y-2">
      <NumberInput
        label="Seconds"
        value={seconds}
        min={0}
        onChange={onSecondsChange}
      />
      <details
        open={detailOpen}
        className="rounded-md border border-border bg-muted/30 px-3 py-2"
      >
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Episodes{" "}
          <span className="ml-1 text-[0.65rem] text-muted-foreground/80">
            (optional — Start/End per occurrence)
          </span>
        </summary>
        <div className="mt-2 space-y-2">
          {(episodes ?? []).map((ep, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <input
                type="datetime-local"
                value={toLocalInput(ep.startedAt)}
                onChange={(e) => {
                  const next = (episodes ?? []).map((x, idx) =>
                    idx === i
                      ? { ...x, startedAt: fromLocalInput(e.target.value) }
                      : x,
                  );
                  onEpisodesChange(next);
                }}
                className="rounded border border-border bg-background px-1.5 py-1"
              />
              <span className="text-muted-foreground">→</span>
              <input
                type="datetime-local"
                value={toLocalInput(ep.endedAt)}
                onChange={(e) => {
                  const next = (episodes ?? []).map((x, idx) =>
                    idx === i
                      ? { ...x, endedAt: fromLocalInput(e.target.value) }
                      : x,
                  );
                  onEpisodesChange(next);
                }}
                className="rounded border border-border bg-background px-1.5 py-1"
              />
              <button
                type="button"
                onClick={() =>
                  onEpisodesChange((episodes ?? []).filter((_, idx) => idx !== i))
                }
                className="rounded border border-border bg-background px-1.5 text-muted-foreground hover:bg-muted"
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              const startedAt = new Date(now.getTime() - seconds * 1000).toISOString();
              const endedAt = now.toISOString();
              onEpisodesChange([...(episodes ?? []), { startedAt, endedAt }]);
            }}
            className="rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-muted"
          >
            + Add episode
          </button>
        </div>
      </details>
    </div>
  );
}

// datetime-local <input> wants "YYYY-MM-DDTHH:MM" without timezone. We
// store ISO strings (UTC) in the model — these helpers round-trip while
// honoring the user's local clock so what they see and what they typed
// match what they meant.
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(local: string): string {
  if (!local) return "";
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

function NumberInput({
  label,
  value,
  min,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        step={step ?? 1}
        onChange={(e) => {
          // <input type="number"> with an empty string returns NaN from
          // Number(""); coerce to a safe floor so downstream consumers
          // never see NaN. Without this, NaN propagates into the request
          // body, JSON-stringifies as null, and the API 400s with a
          // generic Zod error far from the user's keystroke.
          const raw = Number(e.target.value);
          const safe = Number.isFinite(raw) ? raw : (min ?? 0);
          onChange(Math.max(min ?? -Infinity, safe));
        }}
        className="w-24 rounded-md border border-border bg-background px-2 py-1 text-right text-sm"
      />
    </label>
  );
}

function RubricButtons({
  level,
  max,
  onSelect,
}: {
  level: number;
  max: number;
  onSelect: (v: number) => void;
}) {
  return (
    <div className="grid grid-flow-col gap-2">
      {Array.from({ length: max + 1 }, (_, i) => i).map((v) => {
        const active = v === level;
        return (
          <button
            key={v}
            type="button"
            onClick={() => onSelect(v)}
            className={`rounded-lg border px-3 py-2 text-sm transition ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background hover:bg-muted"
            }`}
          >
            {v}
          </button>
        );
      })}
    </div>
  );
}
