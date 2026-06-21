import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { navItemDataRef } from "@plugin/ui";
import { getHost } from "@/boot";
import { HostShell } from "@/HostShell/index.js";
import "@plugin/ui/tokens.css";
import "./globals.css";

export const metadata = {
  title: {
    default: "plugin2",
    template: "%s · plugin2",
  },
  description:
    "Document-centric special-education management. Foundation host + matter workspace.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}): Promise<React.ReactElement> {
  const host = await getHost();
  const cookieStore = await cookies();
  const hdrs = await headers();
  const currentPath = hdrs.get("x-pathname") ?? "/";

  const currentPersona = await host.auth.getCurrentPersona({
    cookies: {
      get(name: string) {
        const c = cookieStore.get(name);
        return c === undefined ? undefined : { value: c.value };
      },
    },
  });
  const availablePersonas = await host.auth.listAvailablePersonas();

  host.instance.extensionRegistry.resolve();
  const allNavItems = host.instance.extensionRegistry.childrenOf(
    "nav:core/app",
    "items",
    navItemDataRef,
  );

  

  
  // Persona-shaped nav-item labels. Plugins declare a default label; the
  // host rewrites for personas whose mental model differs from staff. Keep
  // the canonical staff label as the fallback.
  const NAV_LABEL_OVERRIDES: Readonly<{
    [navHref: string]: Readonly<{ [personaKind: string]: string }>;
  }> = {
    "/": {
      family: "Your students",
      student: "Your record",
      administrator: "All matters",
      auditor: "All matters",
      // Match the per-persona page heading (MatterListPage PERSONA_HEADER)
      // so the nav label and the page title never disagree.
      evaluator: "Students",
      special_ed_teacher: "Students",
      gen_ed_teacher: "Students",
      related_service_provider: "Students",
    },
    "/deadlines": {
      // DeadlinesPage titles this "Upcoming dates" for families/students.
      family: "Upcoming dates",
      student: "Upcoming dates",
    },
    "/people": {
      family: "Your team",
      student: "Your team",
    },
  };

  const navItems = allNavItems
    .filter((item) => {
      const allow = item.visibleTo;
      if (allow === undefined || allow.length === 0) return true;
      if (currentPersona === null) return false;
      return allow.includes(currentPersona.kind);
    })
    .map((item) => {
      if (currentPersona === null || item.href === undefined) return item;
      const overrides = NAV_LABEL_OVERRIDES[item.href];
      const override = overrides?.[currentPersona.kind];
      return override !== undefined ? { ...item, label: override } : item;
    });

  return (
    <html lang="en">
      <body>
        <HostShell
          navItems={[...navItems]}
          currentPath={currentPath}
          currentPersona={currentPersona}
          availablePersonas={availablePersonas}
        >
          {children}
        </HostShell>
      </body>
    </html>
  );
}
