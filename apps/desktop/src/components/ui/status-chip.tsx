/**
 * Goal status chip. Active / Met / Discontinued. Color encoded so the
 * eye can sort a list of goal cards at a glance.
 *
 * Status is *structure* too — most pages should group goals by status
 * (Active section, Met section collapsed by default) rather than rely
 * on this chip alone. But the chip stays for in-context labeling.
 */
export function StatusChip({
  status,
}: {
  status: "active" | "met" | "discontinued" | string;
}) {
  const style = {
    active: {
      bg: "transparent",
      fg: "var(--color-ink)",
      border: "var(--color-hairline)",
    },
    met: {
      bg: "var(--color-ok)",
      fg: "#ffffff",
      border: "var(--color-ok)",
    },
    discontinued: {
      bg: "transparent",
      fg: "var(--color-muted)",
      border: "var(--color-hairline)",
    },
  }[status as "active" | "met" | "discontinued"] ?? {
    bg: "transparent",
    fg: "var(--color-muted)",
    border: "var(--color-hairline)",
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "2px 8px",
        borderRadius: 999,
        background: style.bg,
        color: style.fg,
        border: `1px solid ${style.border}`,
        fontSize: 11,
        fontWeight: 500,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        lineHeight: 1.4,
      }}
    >
      {status}
    </span>
  );
}
