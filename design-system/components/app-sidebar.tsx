"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Briefcase,
  Building2,
  CalendarDays,
  CircleDot,
  Contact,
  CheckSquare,
  FileDiff,
  FilePen,
  FileSpreadsheet,
  FolderTree,
  GitPullRequest,
  Heart,
  Inbox,
  KanbanSquare,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  LogIn,
  MessagesSquare,
  Settings,
  Sparkles,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PERSONAS, type PersonaKind } from "@/lib/personas";

type NavItem = { href: string; label: string; icon: LucideIcon };
type NavSection = { title: string; items: NavItem[] };

const sections: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/", label: "Home", icon: Sparkles },
      { href: "/queue", label: "Today's queue", icon: CheckSquare },
      { href: "/dashboards/overview", label: "Dashboards", icon: LayoutDashboard },
      { href: "/monitoring", label: "Monitoring", icon: Activity },
      { href: "/composer", label: "Plan composer", icon: FilePen },
      { href: "/log/service", label: "Service log", icon: Timer },
      { href: "/students/alex-r", label: "Students", icon: Users },
      { href: "/matters", label: "Matters", icon: Briefcase },
      { href: "/people", label: "People", icon: Contact },
      { href: "/file", label: "Cumulative file", icon: FolderTree },
      { href: "/admin/caseloads", label: "District lens", icon: Building2 },
      { href: "/admin/people", label: "People admin", icon: Contact },
    ],
  },
  {
    title: "Changes",
    items: [
      { href: "/changes", label: "IEP changes", icon: FileDiff },
      { href: "/requests", label: "Requests", icon: CircleDot },
      { href: "/pulls", label: "Pull requests", icon: GitPullRequest },
    ],
  },
  {
    title: "Apps",
    items: [
      { href: "/mail", label: "Mail", icon: Inbox },
      { href: "/chat", label: "Chat", icon: MessagesSquare },
      { href: "/kanban", label: "Tasks", icon: KanbanSquare },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/views", label: "Views", icon: LayoutGrid },
      { href: "/files", label: "Files", icon: FolderTree },
      { href: "/forms", label: "Forms", icon: FileSpreadsheet },
    ],
  },
  {
    title: "Reference",
    items: [
      { href: "/family", label: "Family lens", icon: Heart },
      { href: "/gallery", label: "Element gallery", icon: LayoutTemplate },
      { href: "/compositions", label: "Compositions", icon: LayoutTemplate },
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/sign-in", label: "Sign in", icon: LogIn },
    ],
  },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppSidebar({
  persona,
  ...props
}: React.ComponentProps<typeof Sidebar> & { persona: PersonaKind }) {
  const isActive = useIsActive();
  const viewer = PERSONAS[persona];
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/">
                <span className="flex aspect-square size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <span className="font-mono text-micro tracking-[0.06em]">
                    ds
                  </span>
                </span>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold">Design system</span>
                  <span className="truncate text-micro text-muted-foreground">
                    Editorial Minimalism
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {sections.map((section) => (
          <SidebarGroup key={section.title}>
            <SidebarGroupLabel>{section.title}</SidebarGroupLabel>
            <SidebarMenu>
              {section.items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.href)}
                    tooltip={item.label}
                  >
                    <Link href={item.href}>
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg">
              <InitialsAvatar initials={viewer.initials} size="sm" />
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate font-medium">{viewer.name}</span>
                <span className="truncate text-micro text-muted-foreground">
                  {viewer.role}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
