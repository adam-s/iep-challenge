import Link from "next/link";
import { cn } from "@/lib/utils";

export type AdminKpiTone =
  | "neutral"
  | "indigo"
  | "amber"
  | "emerald"
  | "rose"
  | "sky"
  | "violet";

const TONE_CLASSES: Record<AdminKpiTone, { bg: string; ring: string; fg: string; label: string }> = {
  neutral: {
    bg: "bg-zinc-50 dark:bg-zinc-900",
    ring: "ring-zinc-200 dark:ring-zinc-800",
    fg: "text-zinc-900 dark:text-zinc-100",
    label: "text-zinc-500",
  },
  indigo: {
    bg: "bg-indigo-50 dark:bg-indigo-950/40",
    ring: "ring-indigo-200 dark:ring-indigo-900",
    fg: "text-indigo-900 dark:text-indigo-200",
    label: "text-indigo-700/70 dark:text-indigo-300/70",
  },
  amber: {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    ring: "ring-amber-200 dark:ring-amber-900",
    fg: "text-amber-900 dark:text-amber-200",
    label: "text-amber-700/70 dark:text-amber-300/70",
  },
  emerald: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    ring: "ring-emerald-200 dark:ring-emerald-900",
    fg: "text-emerald-900 dark:text-emerald-200",
    label: "text-emerald-700/70 dark:text-emerald-300/70",
  },
  rose: {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    ring: "ring-rose-200 dark:ring-rose-900",
    fg: "text-rose-900 dark:text-rose-200",
    label: "text-rose-700/70 dark:text-rose-300/70",
  },
  sky: {
    bg: "bg-sky-50 dark:bg-sky-950/40",
    ring: "ring-sky-200 dark:ring-sky-900",
    fg: "text-sky-900 dark:text-sky-200",
    label: "text-sky-700/70 dark:text-sky-300/70",
  },
  violet: {
    bg: "bg-violet-50 dark:bg-violet-950/40",
    ring: "ring-violet-200 dark:ring-violet-900",
    fg: "text-violet-900 dark:text-violet-200",
    label: "text-violet-700/70 dark:text-violet-300/70",
  },
};

export function AdminKpiTile({
  label,
  value,
  hint,
  tone = "neutral",
  href,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: AdminKpiTone;
  href?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const t = TONE_CLASSES[tone];
  const content = (
    <div className={cn("flex flex-col gap-2 rounded-lg p-4 ring-1", t.bg, t.ring)}>
      <div className={cn("flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider", t.label)}>
        <span>{label}</span>
        {Icon ? <Icon className="size-3.5" /> : null}
      </div>
      <div className={cn("font-semibold tabular-nums", t.fg)} style={{ fontSize: "1.875rem", lineHeight: 1 }}>
        {value}
      </div>
      {hint ? <div className="text-xs text-zinc-500">{hint}</div> : null}
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="group block focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 rounded-lg">
        {content}
      </Link>
    );
  }
  return content;
}
