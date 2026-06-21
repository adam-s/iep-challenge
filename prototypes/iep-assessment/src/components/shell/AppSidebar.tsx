"use client";

// Unified sidebar nav for the whole app. The (dashboard) route group
// wraps every page (including capture at /) so this nav is visible on
// every route. Shape mirrors prototypes/iep-rights-graph/src/components/
// shell/AppSidebar.tsx so a future merge can collapse to one shell.

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  GraduationCap,
  Library,
  NotebookPen,
  Settings,
  Target,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

// Capture is the in-the-moment teacher surface (single-task, mobile-
// friendly). Caseload / Goals / Library / Settings are the
// out-of-the-moment management surfaces. Capture sits first because
// it's what teachers reach for during instruction.
const NAV_ITEMS = [
  { href: "/", label: "Capture", icon: NotebookPen },
  { href: "/students", label: "Caseload", icon: GraduationCap },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/library", label: "Library", icon: Library },
  { href: "/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string): boolean {
  // Exact match for "/" — `startsWith("/")` is always true and would
  // light up Capture for every route.
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}

export function AppSidebar() {
  const pathname = usePathname();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        {/* In icon-collapsed mode the sidebar narrows to its icon
            width; hiding the title text keeps the brand row from
            wrapping or overflowing. The icon stays visible. */}
        <Link
          href="/students"
          className="flex items-center gap-2 px-2 py-1.5"
        >
          <ClipboardList className="size-4 shrink-0" />
          <span className="text-sm font-semibold group-data-[collapsible=icon]:hidden">
            IEP Assessment
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={active}
                      render={
                        <Link
                          href={item.href}
                          className={cn(
                            "flex items-center gap-2 text-sm",
                            active && "font-semibold",
                          )}
                        />
                      }
                    >
                      <item.icon className="size-4" />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="text-xs text-muted-foreground px-3 py-2 group-data-[collapsible=icon]:hidden">
        v1 — synthetic data, no auth
      </SidebarFooter>
    </Sidebar>
  );
}
