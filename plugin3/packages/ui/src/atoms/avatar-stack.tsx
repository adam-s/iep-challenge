/** AvatarStack — a DOMAIN atom (ours), composed FROM the vendored Kibo AvatarStack
 *  (overlap via a radial-gradient mask cutout, no rings). Initials avatars for a
 *  team / collaborators, with a +N overflow chip; `label` shows as a native
 *  tooltip (role/name) so identity never rides on the avatar color alone. */
import { Avatar, AvatarFallback } from "../components/ui/avatar.js";
import { AvatarStack as KiboAvatarStack } from "../components/kibo/avatar-stack.js";

export function AvatarStack(props: {
  readonly people: ReadonlyArray<{ readonly initials: string; readonly label?: string }>;
  readonly max?: number;
  readonly size?: number;
}) {
  const max = props.max ?? 6;
  const size = props.size ?? 28;
  const shown = props.people.slice(0, max);
  const extra = props.people.length - shown.length;
  return (
    <KiboAvatarStack data-component="avatar-stack" size={size}>
      {shown.map((p, i) => (
        <Avatar key={i} title={p.label}>
          <AvatarFallback className="text-xs">{p.initials}</AvatarFallback>
        </Avatar>
      ))}
      {extra > 0 ? (
        <span className="flex size-full items-center justify-center bg-muted text-xs font-medium text-muted-foreground">
          +{extra}
        </span>
      ) : null}
    </KiboAvatarStack>
  );
}
