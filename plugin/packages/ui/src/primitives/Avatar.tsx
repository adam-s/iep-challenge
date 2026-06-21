/**
 * Avatar — initials on a soft seeded background.
 *
 * Identity comes from initials + a deterministic color seeded on the
 * id, so the same person is always the same tone. Sizes follow the
 * gallery primitive scale: 24 / 28 / 36 / 40 px.
 *
 * Pure visual primitive — no domain coupling — so it lives in
 * `@plugin/ui/primitives` (D-0036). Both `plugin-messages` and
 * `plugin-meetings` import it from here.
 *
 * No React-state, no event handlers — pure rendering — so this file
 * does NOT need "use client".
 */
import type { ReactNode } from "react";

/** Iter 75: single neutral tone — color is for semantic state, not
 *  identity. See PersonaChip.ts avatarColorFor for the same lift. */
const NEUTRAL_TONE = {
  bg: "var(--ui-canvas-soft-2)",
  fg: "var(--ui-ink-soft)",
};

function pickTone(_seed: string): { bg: string; fg: string } {
  return NEUTRAL_TONE;
}

function initialsFromName(name: string): string {
  // Strip parenthesized suffixes like "Pat Rivera (parent)" → "Pat
  // Rivera" so initials don't pick up the "(" character.
  const cleaned = name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  // Strip a leading honorific so "Dr. Patel" → "Patel".
  const noHonorific = cleaned.replace(
    /^(mr|mrs|ms|dr|prof|sr|jr)\.?\s+/i,
    "",
  );
  // Keep only alphanumeric runs so punctuation (periods, dashes,
  // em-dashes) doesn't slip through into the initial.
  const parts = noHonorific
    .split(/[^a-z0-9]+/i)
    .filter((s) => s.length > 0);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "··";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return ((first[0] ?? "") + (last?.[0] ?? "")).toUpperCase();
}

export interface AvatarProps {
  /** Display name; initials are derived from it when `glyph` is not set. */
  name?: string | null;
  /** Override the seed used to pick a tone (defaults to name). */
  seed?: string | null;
  /** When set, replaces initials with a single character (e.g. an
   * audience glyph like ○ ⚫ ◐). */
  glyph?: string | null;
  /**
   * Extended with 44 (the ceremonial "profile header" size used by
   * DetailWorkspace's title bar). Pulls from --ui-avatar-size-*
   * tokens; sm/md/lg are aliases for the three canonical sizes.
   */
  size?: 24 | 28 | 36 | 40 | 44 | "sm" | "md" | "lg";
  /** White ring around the circle — for overlapping participant stacks. */
  ring?: boolean;
}

const SIZE_ALIAS: Record<"sm" | "md" | "lg", number> = {
  sm: 24,
  md: 28,
  lg: 44,
};

export function Avatar({
  name,
  seed,
  glyph,
  size = 28,
  ring = false,
}: AvatarProps): ReactNode {
  const resolvedSize: number =
    typeof size === "string" ? SIZE_ALIAS[size] : size;
  const display = glyph
    ? glyph
    : name
      ? initialsFromName(name)
      : "··";
  const tone = pickTone(seed ?? name ?? display);
  const fontSize =
    resolvedSize <= 24
      ? 9
      : resolvedSize <= 28
        ? 10
        : resolvedSize <= 36
          ? 12
          : resolvedSize <= 40
            ? 13
            : 15;
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-medium"
      style={{
        width: resolvedSize,
        height: resolvedSize,
        background: tone.bg,
        color: tone.fg,
        fontSize,
        letterSpacing: "0.02em",
        boxShadow: ring ? "0 0 0 2px var(--ui-surface)" : undefined,
      }}
    >
      {display}
    </span>
  );
}
