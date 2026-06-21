import type { ElementType, LabelHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

// SectionLabel — the ONE micro-uppercase label, whatever its structural role:
// a section eyebrow (sidebar groups, card sections, rail headers), a <dt> field
// term, or a <th> table-axis header. They had all drifted in letter-spacing
// (0.08–0.16em); the canonical treatment is micro · medium · uppercase · 0.12em.
// `as` keeps the right semantic tag (a <dt> stays a <dt> in its <dl>) while the
// look stays single-precedent — the same lesson as Heading's `as`. Two tones:
// `muted` (default) and `accent` (the indigo eyebrow). Reach for this instead of
// re-typing the utility string. (Colour-INHERITING inline labels — a status-tinted
// "Blocked by" — are a different element and stay hand-rolled.)
const EYEBROW_TONE = {
  muted: "text-muted-foreground",
  accent: "text-primary",
} as const;

export function SectionLabel({
  children,
  tone = "muted",
  as,
  className,
  ...props
}: {
  children: ReactNode;
  tone?: "muted" | "accent";
  as?: ElementType;
  className?: string;
  // LabelHTMLAttributes ⊃ HTMLAttributes; admits htmlFor for as="label"/as={Label}
} & LabelHTMLAttributes<HTMLElement>) {
  const Tag = as ?? "div";
  return (
    <Tag
      data-component="eyebrow"
      className={cn(
        "text-micro font-medium uppercase tracking-[0.12em]",
        EYEBROW_TONE[tone],
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

// SectionHeader — a SectionLabel paired with an optional trailing action and/or
// count, on one baseline. The standard "TITLE … 3 open" / "TITLE … All" row.
export function SectionHeader({
  title,
  count,
  action,
  className,
}: {
  title: ReactNode;
  count?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", className)}>
      <SectionLabel>{title}</SectionLabel>
      {action ?? (count != null ? (
        <span className="text-label text-muted-foreground">{count}</span>
      ) : null)}
    </div>
  );
}
