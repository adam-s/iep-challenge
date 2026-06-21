/**
 * PersonaChip — colored-initials avatar + name pair, used anywhere
 * the UI attributes content to a persona (audit rows, decision
 * authors, signature ceremony rows, attendance lists, etc).
 *
 * Iter 37 (polish list §A4). The same color treatment the topbar
 * persona switcher uses (iter 27), promoted to a reusable primitive
 * so attribution reads identically across every surface. Single
 * colored circle next to every persona name = at-a-glance "who did
 * what" without a legend.
 *
 * Server-component-safe (no hooks, no event handlers). Drop into
 * any JSX, pass the persona name, get a deterministic colored
 * avatar back.
 */
import type { ReactNode } from "react";

/**
 * Iter 75 (visual tightening): one neutral tone for everyone. The
 * pre-iter-75 random-pastel-by-id-hash made the roster read as
 * "auto-generated lorem-ipsum users" — the single biggest "this is
 * a prototype" tell in the person rows. FAANG-tier products use a
 * single neutral avatar background (slate / canvas-soft) with the
 * initials as the only differentiator. Color, when used at all,
 * encodes semantic state (kind, status) — not identity.
 *
 * Signature preserved so callers don't need to change; the seed
 * argument is now ignored. Future iterations can re-introduce
 * meaningful color via an explicit `tone` prop on consumers.
 */
const NEUTRAL_TONE = { bg: "var(--ui-canvas-soft-2)", fg: "var(--ui-ink-soft)" };

export function avatarColorFor(_key: string): { bg: string; fg: string } {
  return NEUTRAL_TONE;
}

export function initialsOf(displayName: string): string {
  const parts = displayName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0] ?? "?").slice(0, 2).toUpperCase();
  return (
    (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")
  ).toUpperCase();
}

export interface PersonaChipProps {
  /** Stable id for the persona — used to derive the avatar color
   *  deterministically. Use the persona's id if you have it; falls
   *  back to displayName when unset. */
  readonly id?: string;
  /** Display name shown next to the avatar. */
  readonly displayName: string;
  /** Optional role label rendered as a chip under the name. */
  readonly role?: string;
  /** Avatar size in px. Default 24 (inline). 32 for cards, 40 for
   *  the topbar variant. */
  readonly size?: number;
  /** Compact mode: avatar + name only (no role chip). */
  readonly compact?: boolean;
}

export function PersonaChip(props: PersonaChipProps): ReactNode {
  const size = props.size ?? 24;
  const colorKey = props.id ?? props.displayName;
  const { bg, fg } = avatarColorFor(colorKey);
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <span
        aria-hidden
        className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
        style={{
          width: size,
          height: size,
          background: bg,
          color: fg,
          fontSize: Math.max(9, size * 0.42),
          letterSpacing: "0.02em",
        }}
      >
        {initialsOf(props.displayName)}
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className="text-sm font-medium text-ink"
          
        >
          {props.displayName}
        </span>
        {!props.compact && props.role !== undefined && (
          <span
            className="text-label font-medium uppercase tracking-eyebrow text-subtle"
            
          >
            {props.role}
          </span>
        )}
      </span>
    </span>
  );
}
