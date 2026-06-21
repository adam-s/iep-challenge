import type { ReactNode } from "react";

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      className="grid grid-cols-1 gap-6 py-8 md:grid-cols-[260px_1fr]"
      style={{ borderTop: "1px solid var(--shell-hairline)" }}
    >
      <div>
        <h2 className="text-base font-medium tracking-tight" style={{ color: "var(--shell-ink)" }}>
          {title}
        </h2>
        {description ? (
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            {description}
          </p>
        ) : null}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function Field({
  label,
  helper,
  required,
  children,
}: {
  label: string;
  helper?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span
        className="mb-1 inline-flex items-baseline gap-1 text-sm font-medium"
        style={{ color: "var(--shell-ink)" }}
      >
        {label}
        {required ? (
          <span style={{ color: "#c4564a" }} aria-label="required">
            *
          </span>
        ) : null}
      </span>
      {children}
      {helper ? (
        <span
          className="mt-1 block text-xs leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {helper}
        </span>
      ) : null}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className="block w-full rounded-md border bg-white px-3 py-2 text-sm outline-none transition-shadow focus:ring-2"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
      }}
    />
  );
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className="block w-full rounded-md border bg-white px-3 py-2 text-sm outline-none transition-shadow focus:ring-2"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
        minHeight: 96,
      }}
    />
  );
}

export function FormFooter({
  primary,
  secondary,
  note,
}: {
  primary: string;
  secondary?: string;
  note?: string;
}) {
  return (
    <footer
      className="sticky bottom-0 flex items-center justify-between gap-3 px-8 py-4"
      style={{
        borderTop: "1px solid var(--shell-hairline)",
        background: "rgba(255, 255, 255, 0.92)",
        backdropFilter: "blur(4px)",
      }}
    >
      {note ? (
        <span className="text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          {note}
        </span>
      ) : (
        <span />
      )}
      <div className="flex gap-2">
        {secondary ? (
          <button
            className="rounded-md border px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            {secondary}
          </button>
        ) : null}
        <button
          className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          {primary}
        </button>
      </div>
    </footer>
  );
}
