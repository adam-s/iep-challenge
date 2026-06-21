"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, QrCode, Settings, Users } from "lucide-react";

/**
 * Sidebar nav with active-state highlighting. Reads the current
 * pathname; matches by prefix so deep routes (e.g. /students/[id])
 * keep their parent item active.
 *
 * Items are defined inline because passing lucide icon components
 * (function refs) across the RSC boundary isn't supported.
 */

const items = [
  { href: "/students", label: "Students", Icon: Users },
  { href: "/library", label: "Templates", Icon: FileText },
  { href: "/connect", label: "Connect phone", Icon: QrCode },
  { href: "/settings", label: "Settings", Icon: Settings },
] as const;

export function SidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const pathname = usePathname() ?? "/";
  return (
    <nav
      className="flex-1 overflow-y-auto py-3"
      style={{ paddingLeft: collapsed ? 6 : 12, paddingRight: collapsed ? 6 : 12 }}
    >
      <ul className="flex flex-col gap-px">
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.Icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className="group flex items-center rounded-md text-sm transition-colors"
                style={{
                  color: active ? "var(--color-data)" : "var(--color-ink)",
                  background: active
                    ? "color-mix(in srgb, var(--color-data) 10%, var(--color-surface))"
                    : "transparent",
                  fontWeight: active ? 500 : 400,
                  borderLeft: active
                    ? "2px solid var(--color-data)"
                    : "2px solid transparent",
                  height: 36,
                  gap: collapsed ? 0 : 10,
                  justifyContent: collapsed ? "center" : "flex-start",
                  paddingLeft: collapsed ? 0 : active ? 10 : 12,
                  paddingRight: collapsed ? 0 : 10,
                }}
              >
                <Icon size={16} strokeWidth={active ? 2 : 1.75} />
                {collapsed ? null : <span>{item.label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
