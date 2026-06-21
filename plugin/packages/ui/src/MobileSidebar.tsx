"use client";

/**
 * MobileSidebar — drawer-style nav for narrow viewports.
 *
 * Iter 33 (polish list §D1). The desktop Sidebar is `hidden md:flex`
 * — below 768px the sidebar disappears with no replacement, which
 * makes the app unusable on phones. This component replaces the
 * Menu icon in the topbar (mobile-only) with a trigger that slides
 * the sidebar contents in from the left as a drawer.
 *
 * Takes the same `brand` + `sections` data the desktop Sidebar
 * uses — single source of truth for nav, two presentations.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X, Compass } from "lucide-react";
import type { SidebarSection } from "./AppShell.js";

export interface MobileSidebarProps {
  readonly brand?: { label: string; href?: string; tagline?: string };
  readonly sections: readonly SidebarSection[];
}

export function MobileSidebar(props: MobileSidebarProps): ReactNode {
  const [open, setOpen] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const brand = props.brand ?? { label: "plugin/host" };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    closeBtnRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        data-mobile-sidebar-trigger
        onClick={() => setOpen(true)}
        aria-label="Open navigation"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md md:hidden"
        style={{
          color: "var(--ui-ink)",
          background: "var(--ui-canvas-soft)",
        }}
      >
        <Menu size={16} strokeWidth={1.75} />
      </button>

      {open && (
        <>
          <div
            data-mobile-sidebar-backdrop
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 md:hidden"
            style={{ background: "rgba(15, 23, 42, 0.4)" }}
          />
          <aside
            data-mobile-sidebar
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="fixed left-0 top-0 z-50 flex h-screen w-72 flex-col shadow-2xl md:hidden"
            style={{
              // Iter 48: match the desktop dark-sidebar palette.
              background: "var(--ui-sidebar-bg)",
              color: "var(--ui-sidebar-ink)",
              animation: "mobile-sidebar-in 220ms ease-out",
            }}
          >
            <div
              className="flex items-start justify-between gap-3 px-5 py-4"
              style={{ borderBottom: "1px solid var(--ui-sidebar-hairline)" }}
            >
              <a
                href={brand.href ?? "/"}
                className="inline-flex items-center gap-2.5 font-semibold tracking-tight"
                style={{ color: "var(--ui-sidebar-ink-strong)", fontSize: 15 }}
                onClick={() => setOpen(false)}
              >
                <span
                  aria-hidden
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
                  style={{
                    background: "var(--ui-accent)",
                    color: "var(--ui-surface)",
                  }}
                >
                  <Compass size={15} strokeWidth={2.25} />
                </span>
                <span>{brand.label}</span>
              </a>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sidebar-muted"
                
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">
              {props.sections.map((section) => (
                <div key={section.title} className="mb-5">
                  <div
                    className="px-2 pb-2 text-label font-semibold uppercase tracking-eyebrow text-sidebar-muted"
                    
                  >
                    {section.title}
                  </div>
                  <ul className="flex flex-col gap-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.href}>
                          <a
                            href={item.href}
                            onClick={() => setOpen(false)}
                            className="group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-[var(--ui-sidebar-bg-elev)] text-sidebar-ink"
                            
                          >
                            {Icon !== undefined && (
                              <span
                                aria-hidden
                                className="inline-flex text-sidebar-muted"
                                
                              >
                                <Icon size={16} strokeWidth={1.75} />
                              </span>
                            )}
                            <span>{item.label}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
            <style>{`
              @keyframes mobile-sidebar-in {
                from { transform: translateX(-100%); }
                to   { transform: translateX(0); }
              }
            `}</style>
          </aside>
        </>
      )}
    </>
  );
}
