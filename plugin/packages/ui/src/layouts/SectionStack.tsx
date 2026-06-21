/**
 * SectionStack — vertical rhythm primitive.
 *
 * Iter 60. Whitespace IS the hierarchy
 * ([.claude/reference/composition.md → Spacing IS the hierarchy]).
 * This primitive enforces the five-level semantic gap scale at the
 * call site so pages can't pick `gap-7` or `gap-9` (the audit
 * found 5 different gap values for what should be 1 decision).
 *
 * Usage:
 *
 *   <SectionStack level="section">
 *     <PeopleSection />
 *     <DecisionsSection />
 *     <ActivitySection />
 *   </SectionStack>
 *
 * Levels (semantic, not numeric — see composition.md):
 *   tight    (8px)   within a component
 *   related  (12px)  between related elements in a group
 *   section  (24px)  between sections inside a surface (DEFAULT)
 *   block    (40px)  between independent blocks (header ↔ body ↔ footer)
 *   region   (64px)  between major regions (page outer margins,
 *                    multi-region landings)
 *
 * Pick the level that matches the SEMANTIC relationship. If you find
 * yourself wanting an arbitrary gap, you're missing a semantic
 * level — add a token to tokens.css and a name to the enum below.
 * Don't override.
 */
import type { CSSProperties, ElementType, ReactNode } from "react";

export type SectionStackLevel =
  | "tight"
  | "related"
  | "section"
  | "block"
  | "region";

export interface SectionStackProps {
  readonly level?: SectionStackLevel;
  readonly children: ReactNode;
  /** Render as a different element (li, section, etc.). Default div. */
  readonly as?: ElementType;
  /** Optional data-* identifier for diagnostics. */
  readonly testId?: string;
}

const GAP_TOKEN: Record<SectionStackLevel, string> = {
  tight: "var(--ui-gap-tight)",
  related: "var(--ui-gap-related)",
  section: "var(--ui-gap-section)",
  block: "var(--ui-gap-block)",
  region: "var(--ui-gap-region)",
};

export function SectionStack(props: SectionStackProps): ReactNode {
  const level: SectionStackLevel = props.level ?? "section";
  const Tag: ElementType = props.as ?? "div";
  const style: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: GAP_TOKEN[level],
  };
  const dataAttrs = {
    "data-section-stack": props.testId ?? "",
    "data-stack-level": level,
  };
  return (
    <Tag style={style} {...dataAttrs}>
      {props.children}
    </Tag>
  );
}
