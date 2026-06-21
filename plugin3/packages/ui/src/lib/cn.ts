/**
 * cn — the shadcn class-merge helper. Vendored shadcn/Kibo components import
 * this (relatively) to compose their variant classes with caller-supplied
 * className. `clsx` resolves conditionals; `twMerge` dedupes conflicting
 * Tailwind utilities (last wins) so a caller can override a default.
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
