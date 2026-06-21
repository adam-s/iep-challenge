"use client";

/**
 * `<Link>` — host-agnostic navigation link primitive
 * (D-0039 §11 closure).
 *
 * Plugin pages import this from `@plugin/ui` instead of `next/link`
 * so plugin packages stay Next-agnostic. The current implementation
 * delegates to Next's `<Link>`; a future host swap (Vite SSR, Bun,
 * etc.) re-exports its own implementation here without touching
 * plugin source.
 *
 * Surface intentionally narrow — `href`, `className`, `style`,
 * `children`, plus an opaque grab-bag of `<a>` data-* attributes.
 * If a plugin needs more (replace, scroll, prefetch), add the prop
 * here; don't import Next directly.
 */
import type { CSSProperties, ReactNode } from "react";
import NextLink from "next/link";

export interface LinkProps {
  readonly href: string;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly children: ReactNode;
  readonly target?: "_blank" | "_self" | "_parent" | "_top";
  readonly rel?: string;
  /** Pass any `data-*` attributes the consumer needs (analytics hooks, etc.). */
  readonly [dataAttr: `data-${string}`]: string | undefined;
}

export function Link(props: LinkProps): ReactNode {
  // Spread cleanly: NextLink accepts the same surface.
  return <NextLink {...props}>{props.children}</NextLink>;
}
