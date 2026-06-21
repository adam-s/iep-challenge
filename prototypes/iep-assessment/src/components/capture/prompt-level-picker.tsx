"use client";

import { cn } from "@/lib/utils";
import { type PromptLevel, PROMPT_LEVELS } from "@/lib/measurement";
import { texasPromptCode, texasPromptLong } from "@/lib/texas-export";

const LABEL: Record<PromptLevel, { short: string; long: string }> = {
  independent: { short: "I", long: "Independent" },
  verbal: { short: "V", long: "Verbal" },
  gestural: { short: "G", long: "Gestural" },
  model: { short: "M", long: "Model" },
  partial_physical: { short: "PP", long: "Partial physical" },
  full_physical: { short: "FP", long: "Full physical" },
};

const TOP_FOUR: PromptLevel[] = PROMPT_LEVELS.slice(0, 4) as PromptLevel[];

export function PromptLevelPicker({
  selected,
  onSelect,
}: {
  selected: PromptLevel;
  onSelect: (level: PromptLevel) => void;
}) {
  const physicalActive =
    selected === "partial_physical" || selected === "full_physical";

  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        3. Prompt level
      </h2>
      <div className="grid grid-cols-5 gap-2">
        {TOP_FOUR.map((level) => (
          <PromptButton
            key={level}
            label={LABEL[level].short}
            sub={LABEL[level].long}
            title={`${texasPromptCode(level)} — ${texasPromptLong(level)} (Texas Task Analysis Support Code)`}
            active={selected === level}
            onClick={() => onSelect(level)}
          />
        ))}
        <PromptButton
          label="P"
          sub="Physical"
          title="P — Physical assist (Texas Task Analysis collapses partial + full into one code)"
          active={physicalActive}
          onClick={() => onSelect("partial_physical")}
        />
      </div>
      {physicalActive ? (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <PromptButton
            label="Partial"
            sub="some hand-over-hand"
            title={`P — ${texasPromptLong("partial_physical")}`}
            active={selected === "partial_physical"}
            onClick={() => onSelect("partial_physical")}
            sm
          />
          <PromptButton
            label="Full"
            sub="full hand-over-hand"
            title={`P — ${texasPromptLong("full_physical")}`}
            active={selected === "full_physical"}
            onClick={() => onSelect("full_physical")}
            sm
          />
        </div>
      ) : null}
    </section>
  );
}

function PromptButton({
  label,
  sub,
  title,
  active,
  onClick,
  sm,
}: {
  label: string;
  sub: string;
  title: string;
  active: boolean;
  onClick: () => void;
  sm?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border transition",
        sm ? "py-2" : "py-3",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card hover:bg-muted",
      )}
    >
      <span className={cn("font-semibold", sm ? "text-sm" : "text-base")}>
        {label}
      </span>
      <span
        className={cn("opacity-70", sm ? "text-[0.65rem]" : "text-[0.65rem]")}
      >
        {sub}
      </span>
    </button>
  );
}
