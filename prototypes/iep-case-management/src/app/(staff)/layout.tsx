import Link from "next/link";
import { redirect } from "next/navigation";
import {
  HomeIcon,
  UsersIcon,
  FileTextIcon,
  GavelIcon,
  ShieldCheckIcon,
  ClipboardListIcon,
  CalendarCheckIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { getActingPersona, listPersonaOptions } from "@/lib/rights/persona";
import { PersonaSwitcher } from "@/components/primitives/PersonaSwitcher";
import type { PersonaKind } from "@/types/graph";

type NavItem = { href: string; label: string; Icon: typeof HomeIcon };

function navFor(kind: PersonaKind): NavItem[] {
  switch (kind) {
    case "administrator":
      return [
        { href: "/", label: "Overview", Icon: HomeIcon },
        { href: "/students", label: "Students", Icon: UsersIcon },
        { href: "/ards", label: "ARDs", Icon: CalendarCheckIcon },
        { href: "/compliance", label: "Compliance", Icon: GavelIcon },
        { href: "/admin", label: "District", Icon: ShieldCheckIcon },
        { href: "/ops", label: "Operations", Icon: ClipboardListIcon },
      ];
    case "case_manager":
      return [
        { href: "/", label: "Home", Icon: HomeIcon },
        { href: "/students", label: "Students", Icon: UsersIcon },
        { href: "/ards", label: "ARDs", Icon: CalendarCheckIcon },
        { href: "/compliance", label: "Compliance", Icon: GavelIcon },
      ];
    case "special_ed_teacher":
      return [
        { href: "/", label: "Home", Icon: HomeIcon },
        { href: "/students", label: "Students", Icon: UsersIcon },
      ];
    case "gen_ed_teacher":
    case "related_service_provider":
      return [
        { href: "/today", label: "Today", Icon: CalendarCheckIcon },
        { href: "/students", label: "Students", Icon: UsersIcon },
      ];
    case "evaluator":
      return [
        { href: "/evaluations", label: "Pipeline", Icon: ClipboardListIcon },
        { href: "/students", label: "Students", Icon: UsersIcon },
        { href: "/", label: "Home", Icon: HomeIcon },
      ];
    default:
      return [{ href: "/", label: "Home", Icon: HomeIcon }];
  }
}

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const persona = await getActingPersona();

  // Family persona belongs in the family route group — redirect immediately.
  if (persona.kind === "family") {
    redirect("/family");
  }

  const options = await listPersonaOptions();
  const items = navFor(persona.kind);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" className="border-r border-border-hairline">
        <SidebarHeader className="px-3 py-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md px-2 py-1 text-fg-default hover:bg-bg-surface-muted"
          >
            <span className="inline-flex size-7 items-center justify-center rounded-md bg-fg-default text-bg-canvas">
              <FileTextIcon className="size-4" aria-hidden />
            </span>
            <span className="text-body font-heading">Waypoint</span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map(({ href, label, Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      tooltip={label}
                      render={
                        <Link href={href}>
                          <Icon className="size-4" aria-hidden />
                          <span>{label}</span>
                        </Link>
                      }
                    />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="p-2">
          <PersonaSwitcher current={persona} options={options} />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="bg-bg-canvas">
        <main className="min-h-svh">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
