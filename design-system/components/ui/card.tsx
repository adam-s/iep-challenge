import * as React from "react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"
import { HEADING_VARIANT } from "@/components/ui/heading"

// Card tone — the ONE closed set of tinted/highlighted cards. "accent" is the
// single indigo highlight (no more bg-primary/5 vs /10 vs /[0.04]); the four
// status tones use the shared surface+border triads. A surface must pick a tone,
// never hand-roll a tint. Tone overrides bg + ring color on the base card.
export type CardTone = "default" | "accent" | "ok" | "warning" | "overdue" | "info"

const CARD_TONE: Record<CardTone, string> = {
  default: "",
  accent: "border-surface-accent-border bg-surface-accent",
  ok: "border-status-ok-border bg-status-ok-surface",
  warning: "border-status-warning-border bg-status-warning-surface",
  overdue: "border-status-overdue-border bg-status-overdue-surface",
  info: "border-status-info-border bg-status-info-surface",
}

function Card({
  className,
  size = "default",
  tone = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm"; tone?: CardTone; asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"
  return (
    <Comp
      data-slot="card"
      data-size={size}
      data-tone={tone}
      className={cn(
        "group/card flex flex-col overflow-hidden rounded-xl border border-border bg-card text-sm text-card-foreground has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl",
        // Size gap/padding as PLAIN conditional classes (not data-variant
        // classes) so a caller's `gap-0`/`p-0` — e.g. a flush list-of-rows card —
        // can actually override them via tailwind-merge. The data-variant form
        // won on specificity and silently left a 12px gap + py the caller meant
        // to remove.
        size === "sm" ? "gap-3 py-3" : "gap-4 py-4",
        CARD_TONE[tone],
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-1 rounded-t-xl px-4 group-data-[size=sm]/card:px-3 has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-4 group-data-[size=sm]/card:[.border-b]:pb-3",
        className
      )}
      {...props}
    />
  )
}

// CardTitle — the card-title tier of the type canon. It shares the exact
// <Heading variant="card"> recipe (one card-title treatment system-wide); it
// stays a div because the semantic outline belongs to the page, not the card.
function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(HEADING_VARIANT.card, "leading-snug", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-4 group-data-[size=sm]/card:px-3", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center rounded-b-xl border-t bg-muted/50 p-4 group-data-[size=sm]/card:p-3",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
