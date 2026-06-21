"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  ScrollText,
  Users,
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

const NAV_ITEMS = [
  { href: "/today", label: "Today", icon: CalendarDays },
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/graph", label: "Graph explorer", icon: GitBranch },
  { href: "/students", label: "Students", icon: GraduationCap },
  { href: "/people", label: "People", icon: Users },
  { href: "/ieps", label: "IEPs", icon: ScrollText },
  { href: "/compliance", label: "Compliance", icon: ListChecks },
];

export function AppSidebar() {
  const pathname = usePathname();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link href="/" className="flex items-center gap-2 px-2 py-1.5">
          <GitBranch className="size-4" />
          <span className="text-sm font-semibold">IEP Rights Graph</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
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
      <SidebarFooter className="text-xs text-muted-foreground px-3 py-2">
        v1 — synthetic data, no RLS
      </SidebarFooter>
    </Sidebar>
  );
}
