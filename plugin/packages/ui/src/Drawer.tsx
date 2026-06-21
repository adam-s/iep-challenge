"use client";

/**
 * Drawer — controlled slide-in panel primitive.
 *
 * Iter 55. Extracted from HelpDrawer (iter 29) + JourneyEventDrawer
 * (iter 55) so the two callers share one shell and any future caller
 * gets the same behavior for free.
 *
 * The primitive owns:
 *  - Right- (or left-) side fixed positioning + slide animation
 *  - Backdrop with click-to-close + fade animation
 *  - Escape-key handler
 *  - Focus management (close button focused on open)
 *  - ARIA: role="dialog", aria-modal, aria-label
 *  - Body scroll lock while open
 *  - Default header layout with X close button
 *
 * The caller owns:
 *  - Open state (controlled — pass `open` + `onClose`)
 *  - Trigger button (Drawer doesn't render one — callers wire their
 *    own trigger and flip the `open` boolean)
 *  - Header content (slot rendered to the left of the X)
 *  - Body content (children)
 *  - Optional footer slot (sticky bottom)
 *
 * Two sides supported: `right` (default) and `left`. Both animate
 * via translateX. Animations are inline `<style>` so callers don't
 * need to register keyframes elsewhere.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export interface DrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** Required for a11y (announced as the dialog's name). */
  readonly ariaLabel: string;
  /** Slot rendered in the header above the body, to the left of the
   *  X close button. */
  readonly header?: ReactNode;
  /** Slot rendered in the scrollable body. */
  readonly children: ReactNode;
  /** Optional sticky footer slot (good for primary CTAs). */
  readonly footer?: ReactNode;
  /** Width breakpoint. Default `md` (max-w-md, 28rem). */
  readonly width?: "sm" | "md" | "lg" | "xl";
  /** Which side the drawer slides from. Default `right`. */
  readonly side?: "left" | "right";
  /** Optional data attribute for the panel — useful for test
   *  selectors that want to scope to the right drawer instance. */
  readonly testId?: string;
}

const WIDTH_CLASS: Readonly<Record<NonNullable<DrawerProps["width"]>, string>> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
};

export function Drawer(props: DrawerProps): ReactNode {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const { open, onClose } = props;
  const side = props.side ?? "right";
  const width = props.width ?? "md";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    closeBtnRef.current?.focus();
    // Lock body scroll while open so the page behind doesn't slide
    // around when the user scrolls inside the drawer.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const sideClass = side === "right" ? "right-0" : "left-0";
  const keyframeName = `drawer-in-${side}`;
  const widthClass = WIDTH_CLASS[width];
  const panelStyle =
    side === "right"
      ? {
          background: "var(--ui-surface)",
          borderLeft: "1px solid var(--ui-hairline)",
          animation: `${keyframeName} 240ms cubic-bezier(0.16, 1, 0.3, 1)`,
        }
      : {
          background: "var(--ui-surface)",
          borderRight: "1px solid var(--ui-hairline)",
          animation: `${keyframeName} 240ms cubic-bezier(0.16, 1, 0.3, 1)`,
        };

  return (
    <>
      <div
        onClick={onClose}
        data-drawer-backdrop
        className="fixed inset-0 z-40"
        style={{
          background: "rgba(15, 23, 42, 0.32)",
          animation: "drawer-backdrop-in 180ms ease-out",
        }}
      />
      <aside
        data-drawer
        {...(props.testId !== undefined ? { "data-drawer-id": props.testId } : {})}
        role="dialog"
        aria-modal="true"
        aria-label={props.ariaLabel}
        className={`fixed ${sideClass} top-0 z-50 flex h-screen w-full ${widthClass} flex-col overflow-hidden shadow-xl`}
        style={panelStyle}
      >
        <header
          className="flex items-start justify-between gap-3 border-b p-5 border-hairline"
          
        >
          <div className="min-w-0 flex-1">{props.header}</div>
          <button
            ref={closeBtnRef}
            type="button"
            data-drawer-close
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--ui-canvas-soft)] text-muted"
            
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">{props.children}</div>

        {props.footer !== undefined && (
          <footer
            className="border-t p-4 border-hairline"
            
          >
            {props.footer}
          </footer>
        )}
      </aside>
      <style>{`
        @keyframes drawer-backdrop-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes drawer-in-right {
          from { transform: translateX(100%); }
          to   { transform: translateX(0); }
        }
        @keyframes drawer-in-left {
          from { transform: translateX(-100%); }
          to   { transform: translateX(0); }
        }
      `}</style>
    </>
  );
}
