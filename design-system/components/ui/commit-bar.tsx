import type { ReactNode } from "react";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

// CommitBar — the footer for a binding action (Send / Sign / Acknowledge /
// Submit). It lives on a surface that renders the BODY of what's being bound
// ABOVE it (root rule: never ship a binding verb on a surface that doesn't show
// the body). When `ready` is false the verb is disabled and a reason is shown,
// so a guard never dead-ends — the user sees exactly what's missing.
export function CommitBar({
  ready,
  blockedReason,
  note,
  children,
  className,
}: {
  ready: boolean;
  // Why the action is blocked (shown when !ready). e.g. "Read all seven fields first."
  blockedReason?: string;
  // A persistent caption (e.g. the statutory basis for the action).
  note?: string;
  // The action affordance(s) — Cancel + the binding verb.
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-6 py-4",
        className,
      )}
    >
      <p
        className={cn(
          "flex items-center gap-2 text-label",
          ready ? "text-muted-foreground" : "text-status-warning-fg",
        )}
      >
        {ready ? (
          <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.75} />
        ) : (
          <TriangleAlert className="size-3.5 shrink-0" strokeWidth={1.75} />
        )}
        {ready ? note ?? "Ready to commit." : blockedReason ?? "Not ready yet."}
      </p>
      <div className="flex shrink-0 gap-2">{children}</div>
    </div>
  );
}
