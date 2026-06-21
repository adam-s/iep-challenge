import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Our editorial type scale (text-micro / label / body / title / hero) is a set of
// CUSTOM font-size utilities defined in @theme. tailwind-merge's stock config has
// no idea they're font-sizes, so it lumped them in with the text-COLOR utilities:
// merging `text-label` with `text-foreground` looked like two competing `text-*`
// classes, and the size got DROPPED — every component that combined a type-scale
// class with a text-color in one cn() call silently fell back to the inherited
// 16px. Registering the scale in the `font-size` group fixes it: the sizes now
// conflict only with each other (one size at a time) and coexist with any color.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["micro", "label", "body", "title", "hero"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
