"use client";

import { useEffect, useState, useTransition } from "react";

/**
 * Two-step destructive button: first click arms it (label swaps to the
 * confirm text, auto-disarms after 4s), second click runs the bound
 * server action. Replaces single-click permanent deletes — there is no
 * undo anywhere in the app, so every delete goes through this.
 */
export function ConfirmButton({
  action,
  confirmLabel = "Confirm delete",
  title,
  className,
  style,
  children,
}: {
  action: () => Promise<void>;
  confirmLabel?: string;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const [armed, setArmed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <button
      type="button"
      title={title}
      className={className}
      disabled={pending}
      style={{
        ...style,
        ...(armed
          ? {
              background: "rgba(196,86,74,0.08)",
              borderColor: "rgba(196,86,74,0.4)",
            }
          : null),
        opacity: pending ? 0.6 : style?.opacity,
      }}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        startTransition(async () => {
          await action();
        });
      }}
    >
      {pending ? "Deleting…" : armed ? confirmLabel : children}
    </button>
  );
}
