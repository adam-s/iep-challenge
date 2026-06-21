/**
 * VENDORED from Kibo UI (`@kibo-ui/avatar-stack`) — internals UNCHANGED. Only the
 * import path is repointed at our local `cn` (Kibo's `@/lib/utils` → relative
 * `.js`) and `"use client"` dropped. Overlap is a radial-gradient mask cutout
 * (no rings), sized via `size`. Domain `AvatarStack` (atoms/) composes on top.
 * Adopt; never restyle.
 */
import { Children, type ReactNode } from "react";
import { cn } from "../../lib/cn.js";

export type AvatarStackProps = {
  children: ReactNode;
  className?: string;
  animate?: boolean;
  size?: number;
};

export const AvatarStack = ({
  children,
  className,
  animate = false,
  size = 40,
  ...props
}: AvatarStackProps) => (
  <div
    className={cn(
      "-space-x-1 flex items-center",
      animate && "hover:space-x-0 [&>*]:transition-all",
      className
    )}
    {...props}
  >
    {Children.map(children, (child, index) => {
      if (!child) {
        return null;
      }

      return (
        <div
          className={cn(
            "size-full shrink-0 overflow-hidden rounded-full",
            '[&_[data-slot="avatar"]]:size-full',
            className
          )}
          style={{
            width: size,
            height: size,
            maskImage: index
              ? `radial-gradient(circle ${size / 2}px at -${size / 4 + size / 10}px 50%, transparent 99%, white 100%)`
              : "",
          }}
        >
          {child}
        </div>
      );
    })}
  </div>
);
