import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// PersonName — the one way to render a person's name as text. Names are the app's
// most frequent identity token and had drifted across font-medium/normal and
// foreground/muted. This owns **weight + colour only**; size INHERITS the
// surrounding line (a name is body-size in a header, label-size in a dense row),
// so the same component reads right everywhere. Two tones:
//   • primary (default) — the person leading the line: emphasised, full ink.
//   • secondary — a name in a supporting role (a byline, "assigned to …"): muted.
// Optional `role` trails the name, muted (e.g. "Case manager"). Avatar pairing and
// row layout are the Identity *molecule's* job, not this atom's.
const NAME_TONE = {
  primary: "font-medium text-foreground",
  secondary: "text-muted-foreground",
} as const;

export function PersonName({
  children,
  tone = "primary",
  role,
  truncate,
  className,
}: {
  children: ReactNode;
  tone?: "primary" | "secondary";
  role?: ReactNode;
  truncate?: boolean;
  className?: string;
}) {
  const name = (
    <span
      data-component="person-name"
      className={cn(NAME_TONE[tone], truncate && "min-w-0 truncate", className)}
    >
      {children}
    </span>
  );
  if (!role) return name;
  return (
    <span className="inline-flex min-w-0 items-baseline gap-1.5">
      {name}
      <span className="text-muted-foreground">{role}</span>
    </span>
  );
}
