// Calm "nothing to show" row inside hairline-bordered sections.
// Distinct from CalmCard (which is wider and used by family surfaces).

export function EmptyRow({ label }: { label: string }) {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-6 text-center text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      {label}
    </div>
  );
}
