import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

// Row — the ONE list-row atom: a hairline-separated, optionally-interactive line
// used by the mail list, the people directory, comment threads, file lists, etc.
// `active` adds the indigo left-marker + sunk background (the selected-item
// pattern). `asChild` lets it become a <Link> or <button> without losing styles.
export function Row({
  active,
  interactive = true,
  asChild = false,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  active?: boolean;
  interactive?: boolean;
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="row"
      data-active={active ? "" : undefined}
      className={cn(
        "flex items-center gap-3 border-b border-l-2 border-border border-l-transparent px-4 py-3",
        interactive && "cursor-pointer hover:bg-muted",
        active && "border-l-primary bg-muted",
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}
