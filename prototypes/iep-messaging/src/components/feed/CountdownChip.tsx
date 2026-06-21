import { cn } from "@/lib/cn";

export function CountdownChip({
  schoolDaysOut,
  className,
}: {
  schoolDaysOut: number;
  className?: string;
}) {
  const escalating = schoolDaysOut <= 1;
  const close = schoolDaysOut <= 4 && !escalating;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-mono text-xs tabular-nums",
        escalating && "text-red-600 font-semibold",
        close && "text-zinc-900",
        !escalating && !close && "text-zinc-500",
        className,
      )}
    >
      {escalating ? "⚠" : "◐"} {schoolDaysOut} school {schoolDaysOut === 1 ? "day" : "days"}
    </span>
  );
}
