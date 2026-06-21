import { Flex, Heading, Text } from "@radix-ui/themes";
import * as React from "react";
import { cn } from "../../lib/cn";
import { ActionPair } from "./action-pair";

// EmptyState — the canonical "nothing here yet" surface. Centered icon
// + heading + description + optional ActionPair. Slots inside a Card
// body, or stands alone as a page-level state.

export interface EmptyStateProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: React.ReactNode;
  description?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}

export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  (
    {
      icon: Icon,
      title,
      description,
      primaryAction,
      secondaryAction,
      className,
      ...props
    },
    ref,
  ) => (
    <Flex
      ref={ref}
      direction="column"
      align="center"
      gap="3"
      className={cn("py-12 text-center", className)}
      {...props}
    >
      {Icon ? (
        <div className="rounded-full bg-[var(--gray-3)] p-4">
          <Icon
            className="size-8 text-[var(--gray-9)]"
            aria-hidden
          />
        </div>
      ) : null}
      <Heading as="h3" size="4" weight="medium">
        {title}
      </Heading>
      {description ? (
        <Text size="2" color="gray" className="max-w-md">
          {description}
        </Text>
      ) : null}
      {primaryAction || secondaryAction ? (
        <ActionPair className="mt-2">
          {primaryAction}
          {secondaryAction}
        </ActionPair>
      ) : null}
    </Flex>
  ),
);
EmptyState.displayName = "EmptyState";
