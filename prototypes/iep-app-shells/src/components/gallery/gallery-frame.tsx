import type { ReactNode } from "react";

export function GalleryFrame({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <header
        className="px-8 pt-10 pb-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div className="mx-auto max-w-5xl">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-accent)" }}
          >
            {eyebrow}
          </div>
          <h1
            className="mt-1 font-semibold tracking-tight"
            style={{ fontSize: 28, color: "var(--shell-ink)" }}
          >
            {title}
          </h1>
          {description ? (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
              {description}
            </p>
          ) : null}
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-8 py-10">{children}</div>
    </div>
  );
}

export function Specimen({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section
      className="grid grid-cols-1 gap-6 py-6 md:grid-cols-[200px_1fr]"
      style={{ borderTop: "1px solid var(--shell-hairline)" }}
    >
      <div>
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          {label}
        </div>
        {hint ? (
          <div className="mt-1 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            {hint}
          </div>
        ) : null}
      </div>
      <div>{children}</div>
    </section>
  );
}
