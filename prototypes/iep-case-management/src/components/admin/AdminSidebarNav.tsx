"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_NAV } from "./adminNav";
import { cn } from "@/lib/utils";

export function AdminSidebarNav() {
  const pathname = usePathname() ?? "";
  const groups = ADMIN_NAV.reduce<Record<string, typeof ADMIN_NAV>>((acc, item) => {
    const k = item.group ?? "";
    (acc[k] ??= []).push(item);
    return acc;
  }, {});

  return (
    <nav className="flex-1 overflow-y-auto px-2 py-3">
      {Object.entries(groups).map(([group, items]) => (
        <div key={group} className="mb-4">
          {group ? (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              {group}
            </div>
          ) : null}
          <ul className="space-y-0.5">
            {items.map(({ href, label, Icon }) => {
              const active =
                href === "/ops"
                  ? pathname === "/ops"
                  : pathname === href || pathname.startsWith(href + "/");
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={cn(
                      "group flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
                      active
                        ? "bg-indigo-600 text-white"
                        : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
