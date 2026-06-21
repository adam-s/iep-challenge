/**
 * Card — chrome substrate for elevated content.
 *
 * Subsumes the hand-rolled `<div className="rounded-md border ..."
 * style={{ background: var(--ui-surface), borderColor: var(--ui-hairline) }}>`
 * pattern scattered across plugin/apps/host (~25 callsites).
 *
 * Card carries the CHROME only — radius, hairline border, surface
 * background. Padding stays with the consumer because real callsites
 * use widely varying paddings (p-4 for sections, px-4 py-3 for list
 * rows, px-4 py-6 for empty states, px-3 py-2 for inputs). Encoding
 * five padding variants would be busier than letting the consumer
 * spell it out via className.
 *
 * Tone variants — left for later. Today every card is the same
 * surface/hairline pair; if a callsite wants tinted chrome
 * (canvas-soft background, accent border, etc.) override via style.
 *
 * No "use client" — pure rendering.
 */
import type {
  CSSProperties,
  ElementType,
  HTMLAttributes,
  ReactNode,
} from "react";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Render as a different tag (e.g., <section>, <li>, <ul>, <pre>).
   * Accepts any React.ElementType; the rendered tag inherits Card's
   * chrome (rounded-md border, surface bg) regardless. */
  readonly as?: ElementType;
  /**
   * When true, the card gets a hover transition that tints the
   * background to canvas-soft. Use for clickable/navigable cards
   * (destination tiles, list-rows wrapped in a Link) so the affordance
   * is visible. Pairs naturally with `as="a"` or a Link wrapper.
   */
  readonly hoverable?: boolean;
}

const CARD_STYLE: CSSProperties = {
  background: "var(--ui-surface)",
  borderColor: "var(--ui-hairline)",
};

export function Card(props: CardProps): ReactNode {
  const {
    as: Tag = "div",
    hoverable = false,
    className,
    style,
    children,
    ...rest
  } = props;
  const composedClass = [
    "rounded-md border",
    hoverable ? "transition-colors hover:bg-[var(--ui-canvas-soft)]" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const composedStyle: CSSProperties = { ...CARD_STYLE, ...style };
  return (
    <Tag className={composedClass} style={composedStyle} {...rest}>
      {children}
    </Tag>
  );
}
