import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// EmptyState — an honest empty cell. A calm dashed frame, an optional icon, a
// warm human line, and at most one CTA. Used for "no messages yet", "nothing
// scheduled", "{name} hasn't shared anything". Never a heavy fill or a shrug.
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-10 text-center",
        className,
      )}
    >
      {Icon ? (
        <Icon className="mb-3 size-6 text-muted-foreground" strokeWidth={1.5} />
      ) : null}
      <div className="text-body font-medium text-foreground">{title}</div>
      {description ? (
        <p className="mt-1 max-w-sm text-label leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
