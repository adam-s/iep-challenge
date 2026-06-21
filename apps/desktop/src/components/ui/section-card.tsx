import type { ReactNode } from "react";

/**
 * Standard card container — hairline border, white surface, padded.
 * Optional eyebrow label (uppercase letterspaced), title (H2), and a
 * trailing action slot on the right side of the header.
 */
export function SectionCard({
  eyebrow,
  title,
  action,
  children,
  bodyPadding = "16px 18px",
}: {
  eyebrow?: ReactNode;
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  bodyPadding?: string;
}) {
  const hasHeader = eyebrow || title || action;
  return (
    <section
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
      }}
    >
      {hasHeader ? (
        <header
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 12,
            padding: "12px 18px",
            borderBottom: title ? "1px solid var(--color-hairline)" : undefined,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            {eyebrow ? (
              <div className="label-eyebrow" style={{ paddingBottom: title ? 2 : 0 }}>
                {eyebrow}
              </div>
            ) : null}
            {title ? (
              <h2
                style={{
                  margin: 0,
                  fontSize: "var(--text-h2)",
                  fontWeight: 600,
                  color: "var(--color-ink)",
                  letterSpacing: "-0.01em",
                }}
              >
                {title}
              </h2>
            ) : null}
          </div>
          {action ? <div style={{ flexShrink: 0 }}>{action}</div> : null}
        </header>
      ) : null}
      <div style={{ padding: bodyPadding }}>{children}</div>
    </section>
  );
}
