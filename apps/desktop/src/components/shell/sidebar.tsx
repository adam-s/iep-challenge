"use client";

import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { SidebarNav } from "./sidebar-nav";

const STORAGE_KEY = "sidebar:collapsed";
const EXPANDED_W = 240;
const COLLAPSED_W = 56;

/**
 * Collapsible sidebar (shadcn-style). Widths animate; nav labels hide
 * when collapsed; tooltips on hover (native `title=`) carry the link
 * names. Initial state is read from localStorage so the open/closed
 * choice persists across reloads. To avoid SSR hydration mismatch the
 * initial render is always expanded; the stored state is applied in
 * useEffect.
 */
export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "1") setCollapsed(true);
    setHydrated(true);
  }, []);

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      return next;
    });
  };

  return (
    <aside
      data-collapsed={collapsed ? "true" : "false"}
      className="hidden md:flex shrink-0 flex-col border-r h-full"
      style={{
        width: collapsed ? COLLAPSED_W : EXPANDED_W,
        borderColor: "var(--color-hairline)",
        background: "var(--color-surface)",
        transition: hydrated ? "width 180ms ease" : undefined,
      }}
    >
      <div
        className="shrink-0 flex items-center"
        style={{
          padding: collapsed ? "12px 0" : "14px 16px",
          justifyContent: collapsed ? "center" : "space-between",
          gap: 8,
          minHeight: 56,
        }}
      >
        {collapsed ? (
          <Link
            href="/students"
            title="Local records"
            aria-label="Local records"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md"
            style={{
              background: "var(--color-data)",
              color: "#fff",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.06em",
            }}
          >
            lr
          </Link>
        ) : (
          <div className="min-w-0">
            <Link
              href="/students"
              className="inline-flex items-center gap-2 font-semibold tracking-tight"
              style={{ color: "var(--color-ink)", fontSize: 15 }}
            >
              <span
                aria-hidden
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                style={{
                  background: "var(--color-data)",
                  color: "#fff",
                  fontSize: 11,
                  letterSpacing: "0.06em",
                }}
              >
                lr
              </span>
              <span className="truncate">Local records</span>
            </Link>
            <p
              className="mt-1 text-xs"
              style={{ color: "var(--color-muted)", letterSpacing: 0 }}
            >
              stored on this device
            </p>
          </div>
        )}
        {!collapsed ? (
          <button
            type="button"
            onClick={toggle}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
            style={{
              color: "var(--color-muted)",
              background: "transparent",
              border: "1px solid var(--color-hairline)",
            }}
          >
            <PanelLeftClose size={15} strokeWidth={1.75} />
          </button>
        ) : null}
      </div>

      <div
        className="shrink-0"
        style={{ height: 1, background: "var(--color-hairline)" }}
      />

      <SidebarNav collapsed={collapsed} />

      {collapsed ? (
        <div className="shrink-0 flex items-center justify-center py-3">
          <button
            type="button"
            onClick={toggle}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md"
            style={{
              color: "var(--color-muted)",
              background: "transparent",
              border: "1px solid var(--color-hairline)",
            }}
          >
            <PanelLeftOpen size={15} strokeWidth={1.75} />
          </button>
        </div>
      ) : null}
    </aside>
  );
}
