import { cn } from "@/lib/utils";

// InitialsAvatar — the indigo initials circle used across the sidebar, topbar,
// list rows, and detail headers. Extracted once the same markup appeared in 7+
// places. Pass `initials` directly, or `name` to derive them (first + last).
const SIZES = {
  xs: "size-6 text-micro",
  sm: "size-8 text-label",
  md: "size-9 text-label",
  lg: "size-14 text-title",
} as const;

export type AvatarSize = keyof typeof SIZES;

function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function InitialsAvatar({
  name,
  initials,
  size = "md",
  className,
  muted,
}: {
  name?: string;
  initials?: string;
  size?: AvatarSize;
  className?: string;
  // muted = neutral grey circle (e.g. an email sender) instead of indigo.
  muted?: boolean;
}) {
  const text = initials ?? (name ? deriveInitials(name) : "?");
  return (
    <span
      title={name}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-medium",
        muted ? "bg-muted text-foreground" : "bg-primary text-primary-foreground",
        SIZES[size],
        className,
      )}
    >
      {text}
    </span>
  );
}
