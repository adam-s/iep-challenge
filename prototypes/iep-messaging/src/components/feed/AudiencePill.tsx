import { cn } from "@/lib/cn";
import type { PrivacyTier } from "@/lib/feed/types";

const PILL_CONFIG: Record<
  PrivacyTier,
  { label: string; dot: string; classes: string }
> = {
  policy_public: {
    label: "public",
    dot: "○",
    classes: "border-zinc-300 bg-zinc-50 text-zinc-600",
  },
  district_internal: {
    label: "internal",
    dot: "⚫",
    classes: "border-zinc-700 bg-zinc-100 text-zinc-800",
  },
  student_restricted: {
    label: "restricted",
    dot: "◐",
    classes: "border-amber-400 bg-amber-50 text-amber-900",
  },
  family_visible: {
    label: "family-visible",
    dot: "🟢",
    classes: "border-emerald-500 bg-emerald-50 text-emerald-900",
  },
  formal_record: {
    label: "formal-record",
    dot: "🔵",
    classes: "border-blue-500 bg-blue-50 text-blue-900",
  },
};

export function AudiencePill({
  tier,
  className,
}: {
  tier: PrivacyTier;
  className?: string;
}) {
  const cfg = PILL_CONFIG[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide",
        cfg.classes,
        className,
      )}
      title={`Privacy tier: ${cfg.label}`}
    >
      <span aria-hidden>{cfg.dot}</span>
      {cfg.label}
    </span>
  );
}
