import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// BackButton — the quiet "back to the list" affordance for mobile master-detail
// panes: the chat / mail two-pane collapse and the DetailDrawer's sticky header.
// A muted ghost button with a leading chevron that recedes until tapped. This
// was hand-rolled identically in three places; this is the one definition.
// Composed on Button so it inherits the focus ring + active press states.
export function BackButton({
  label = "Back",
  onClick,
  className,
}: {
  label?: string;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={cn("text-muted-foreground", className)}
    >
      <ChevronLeft strokeWidth={1.75} />
      {label}
    </Button>
  );
}
