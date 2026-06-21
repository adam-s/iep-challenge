/**
 * TimelineItem — the one shape every kind of conversation entry produces, so the
 * <Timeline> can render them uniformly and a NEW kind "lands correctly" just by
 * returning one of these (see ./items for the builders). Mirrors GitHub's PR
 * Conversation feed: a single rail threading items, each with a node + one of two
 * visual treatments.
 *
 *   presentation "card"   → a bordered card, offset (indented) from the rail node
 *                           — comments, the merge box, the composer.
 *   presentation "inline" → a flush, muted one-liner next to a small icon node
 *                           — lifecycle events (opened · signed · in effect, …).
 *
 * Items are sorted by (order, at): content is order 0 (chronological); pinned
 * items sit at the end (merge box 90, composer 99) regardless of timestamp.
 */
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type Presentation = "card" | "inline";

/** Node tint behind an icon (avatars carry no tone). Same palette as StatusPill. */
export type NodeTone = "neutral" | "success" | "warning" | "danger" | "info";

/** What sits ON the rail for an item: a person (avatar), an event (icon), or a spacer. */
export type RailNode =
  | { readonly kind: "avatar"; readonly label: string }
  | { readonly kind: "icon"; readonly icon: LucideIcon; readonly tone?: NodeTone }
  | { readonly kind: "none" };

export interface TimelineItem {
  readonly id: string;
  /** ISO sort key (empty for pinned items, which sort by `order`). */
  readonly at: string;
  /** Pin within the stream — default 0 (chronological); merge box 90, composer 99. */
  readonly order?: number;
  readonly node: RailNode;
  readonly presentation: Presentation;
  readonly body: ReactNode;
}
