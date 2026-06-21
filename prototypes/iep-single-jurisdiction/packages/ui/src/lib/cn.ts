import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The token system in globals.css defines custom text sizes
// (text-micro / text-label / text-body / text-title / text-hero) and
// custom text colors (text-fg-default / text-fg-muted / text-fg-subtle /
// text-status-{ok,info,warning,overdue}-fg). tailwind-merge can't tell
// these apart by default — it would treat `cn("text-hero", "text-fg-default")`
// as a conflict and drop one. Register the size names explicitly so the
// color names (which fall through to the text-color group by default)
// don't collide with them.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["micro", "label", "body", "title", "hero"] },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
