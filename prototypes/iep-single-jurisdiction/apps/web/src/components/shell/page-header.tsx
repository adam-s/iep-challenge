import type { ReactNode } from "react";

// Page header: eyebrow + title + lede + optional actions slot, sitting
// on a hairline divider. Used at the top of every persona surface.

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <header
      className="flex flex-col items-start justify-between gap-4 px-5 pt-7 pb-5 md:flex-row md:gap-6 md:px-8 md:pt-10 md:pb-6"
      style={{ borderBottom: "1px solid var(--shell-hairline)" }}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {eyebrow}
          </div>
        ) : null}
        <h1
          className="mt-1 font-semibold tracking-tight text-[22px] md:text-[28px]"
          style={{ color: "var(--shell-ink)" }}
        >
          {title}
        </h1>
        {description ? (
          <p
            className="mt-2 max-w-2xl text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="w-full md:w-auto md:shrink-0">{actions}</div>
      ) : null}
    </header>
  );
}
