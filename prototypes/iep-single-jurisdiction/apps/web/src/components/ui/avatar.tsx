// Initials avatar — indigo-soft circle with two-letter initials drawn
// from the name's first two whitespace-separated parts. Defaults to a
// dot when no usable letters are present.

export function Avatar({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      aria-hidden
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-medium"
      style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
    >
      {initials || "•"}
    </span>
  );
}
