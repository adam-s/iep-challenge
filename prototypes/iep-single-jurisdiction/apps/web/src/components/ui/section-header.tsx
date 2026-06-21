// Section header: bold tracking-tight title on the left, muted subtitle
// on the right, with baseline alignment. Authored once in
// apps/web/src/app/case-manager/page.tsx; graduated to a component at
// the 9th call site.

export function SectionHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <header className="mb-3 flex items-baseline justify-between gap-4">
      <h2
        className="font-semibold tracking-tight"
        style={{ fontSize: 18, color: "var(--shell-ink)" }}
      >
        {title}
      </h2>
      <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
        {subtitle}
      </p>
    </header>
  );
}
