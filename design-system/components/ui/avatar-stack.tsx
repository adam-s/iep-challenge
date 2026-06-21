import { InitialsAvatar, type AvatarSize } from "@/components/ui/initials-avatar";
import { cn } from "@/lib/utils";

// AvatarStack — a row of overlapping identity avatars with an optional "+N"
// overflow chip. The list-row convention for "the people on this thing" (a
// change's reviewers, a PR's reviewers, a meeting's attendees) where naming each
// would be too heavy. Each avatar carries a `ring-card` halo so the overlap reads
// as separate people, not a smear. Composes InitialsAvatar — no new identity
// render, just the stacking layout.
export function AvatarStack({
  people,
  max = 3,
  size = "xs",
  className,
}: {
  people: { name?: string; initials?: string }[];
  max?: number;
  size?: AvatarSize;
  className?: string;
}) {
  const shown = people.slice(0, max);
  const overflow = people.length - shown.length;
  return (
    <div className={cn("flex items-center -space-x-1.5", className)}>
      {shown.map((p, i) => (
        <InitialsAvatar
          key={`${p.initials ?? p.name}-${i}`}
          name={p.name}
          initials={p.initials}
          size={size}
          muted
          className="ring-2 ring-card"
        />
      ))}
      {overflow > 0 ? (
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full bg-muted text-micro font-medium text-muted-foreground ring-2 ring-card",
            size === "sm" && "size-8 text-label",
          )}
          title={people
            .slice(max)
            .map((p) => p.name)
            .filter(Boolean)
            .join(", ")}
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}
