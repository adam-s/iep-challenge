"use client";

/**
 * `useNavigation()` — host-agnostic client-side navigation hook
 * (D-0039 §11 closure).
 *
 * Plugin pages call this instead of `useRouter()` from
 * `next/navigation`. Returns a minimal surface — `push(href)`,
 * `replace(href)`, `refresh()`, `back()` — that any host can
 * implement.
 *
 * Today the implementation delegates to Next's `useRouter()`;
 * a future host swap re-exports its own implementation here
 * without touching plugin source.
 */
import { useRouter } from "next/navigation";

export interface Navigation {
  push(href: string): void;
  replace(href: string): void;
  refresh(): void;
  back(): void;
}

export function useNavigation(): Navigation {
  const router = useRouter();
  return {
    push: (href) => router.push(href),
    replace: (href) => router.replace(href),
    refresh: () => router.refresh(),
    back: () => router.back(),
  };
}
