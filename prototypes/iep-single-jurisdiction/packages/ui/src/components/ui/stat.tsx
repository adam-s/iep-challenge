import { Card, Flex, Heading, Text } from "@radix-ui/themes";
import * as React from "react";
import { cn } from "../../lib/cn";

// Stat tile. Four across at desktop, two-up at tablet. Rendered as a
// Radix Themes <Card> with a tightly-typeset label + hero value +
// optional caption. Tone maps to a Themes color so the value reads as
// "this number means something" without painting the whole tile.
//
// Optional `href` wraps the body in an anchor that uses the supplied
// `linkComponent` (e.g. next/link) when provided — the admin-home
// "Tile" pattern (homegrown Card-with-anchor) collapses into Stat now
// that anchor support is in the workshop.

export type StatTone = "default" | "ok" | "info" | "warning" | "overdue";

const TONE_TO_COLOR: Record<
  StatTone,
  React.ComponentProps<typeof Heading>["color"]
> = {
  default: undefined,
  ok: "green",
  info: "indigo",
  warning: "amber",
  overdue: "red",
};

export type StatLinkComponent = React.ComponentType<{
  href: string;
  className?: string;
  children?: React.ReactNode;
}>;

export interface StatProps
  extends Omit<React.ComponentProps<typeof Card>, "size"> {
  label: React.ReactNode;
  value: React.ReactNode;
  caption?: React.ReactNode;
  tone?: StatTone;
  /** When set, the tile renders inside an anchor pointing here. */
  href?: string;
  /** Framework-aware link (defaults to a bare `<a>`). */
  linkComponent?: StatLinkComponent;
}

export const Stat = React.forwardRef<HTMLDivElement, StatProps>(
  (
    {
      className,
      label,
      value,
      caption,
      tone = "default",
      href,
      linkComponent: LinkComponent,
      ...props
    },
    ref,
  ) => {
    const body = (
      <Flex direction="column" gap="2">
        <Text
          size="1"
          weight="medium"
          color="gray"
          className="uppercase tracking-wider"
        >
          {label}
        </Text>
        <Heading
          as="h3"
          size="8"
          weight="bold"
          color={TONE_TO_COLOR[tone]}
          className="[font-variant-numeric:tabular-nums]"
        >
          {value}
        </Heading>
        {caption ? (
          <Text size="1" color="gray">
            {caption}
          </Text>
        ) : null}
      </Flex>
    );

    const card = (
      <Card
        ref={ref}
        size="3"
        variant="surface"
        className={cn(
          href &&
            "transition hover:border-status-info-border focus-visible:border-status-info-border",
          className,
        )}
        {...props}
      >
        {body}
      </Card>
    );

    if (!href) return card;

    if (LinkComponent) {
      return (
        <LinkComponent
          href={href}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-info-fg focus-visible:ring-offset-2 rounded-md"
        >
          {card}
        </LinkComponent>
      );
    }
    return (
      <a
        href={href}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-info-fg focus-visible:ring-offset-2 rounded-md"
      >
        {card}
      </a>
    );
  },
);
Stat.displayName = "Stat";
