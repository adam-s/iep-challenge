/**
 * LinkButton — Link styled as a Button (iter 80aa).
 *
 * Absorbs ~23 ad-hoc inline-style "CTA as link" patterns
 * (FeedPage "+ New broadcast", MobileSidebar nav CTAs, Drawer
 * footer actions). Today each call site re-rolls a Link with
 * `style={{ background: var(--ui-accent), color: "white", height:
 * var(--ui-control-h-sm), … }}` — error-prone, never quite the
 * same twice.
 *
 * Mirrors Button's `variant` + `size` axes so a CTA can be a
 * Link OR a Button without callers having to re-style each one.
 * Uses Tailwind utilities from the @theme — zero inline style.
 */
import type { ReactNode } from "react";
import { Link } from "../Link.js";

export type LinkButtonVariant = "solid" | "outline" | "subtle";
export type LinkButtonSize = "sm" | "md";

export interface LinkButtonProps {
  readonly href: string;
  readonly children: ReactNode;
  readonly variant?: LinkButtonVariant;
  readonly size?: LinkButtonSize;
  readonly target?: "_blank" | "_self" | "_parent" | "_top";
  readonly rel?: string;
  readonly className?: string;
  /** Pass any data-* hook for click tests / analytics. */
  readonly [dataAttr: `data-${string}`]: string | undefined;
}

const VARIANT_CLASS: Record<LinkButtonVariant, string> = {
  // accent fill, white text — the dominant "+ Add" / "+ New …" CTA
  solid:
    "bg-accent text-white hover:bg-accent-strong border border-accent",
  // hairline border, ink text — secondary action ("Export", "Cancel")
  outline:
    "bg-surface text-ink border border-hairline hover:bg-canvas-soft",
  // text-only, used inside dense rows
  subtle: "text-accent hover:text-accent-strong border border-transparent",
};

const SIZE_CLASS: Record<LinkButtonSize, string> = {
  sm: "h-control-sm px-3 text-meta",
  md: "h-control-md px-4 text-body",
};

export function LinkButton(props: LinkButtonProps): ReactNode {
  const variant = props.variant ?? "solid";
  const size = props.size ?? "sm";
  const {
    href,
    children,
    variant: _v,
    size: _s,
    target,
    rel,
    className,
    ...dataAttrs
  } = props;
  void _v;
  void _s;
  const cls = [
    "inline-flex items-center justify-center gap-1.5 rounded-md font-semibold no-underline transition-colors",
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Link
      href={href}
      className={cls}
      {...(target !== undefined ? { target } : {})}
      {...(rel !== undefined ? { rel } : {})}
      {...dataAttrs}
    >
      {children}
    </Link>
  );
}
