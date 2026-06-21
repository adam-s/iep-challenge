import * as React from "react";
import { cn } from "../../lib/cn";

// Skeleton — animated placeholder block used in loading.tsx files.
// Single primitive; callers pick width/height via className.

export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "animate-pulse rounded-md bg-bg-surface-muted",
        className,
      )}
      {...props}
    />
  ),
);
Skeleton.displayName = "Skeleton";
