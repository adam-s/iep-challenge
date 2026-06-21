import type { ActingPersona } from "@iep/domain/rights";
import { Box, Flex, Separator } from "@radix-ui/themes";
import { Menu, Search } from "lucide-react";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { switchPersona } from "../../app/actions";

// Staff chrome: persistent sidebar (logo + persona-supplied nav) on the
// left, topbar (search slot + context label + avatar) on top, content
// fills the rest. Persona-aware: the avatar initials, role label, and
// switch-persona affordance all read from the passed-in persona.
//
// `nav` is supplied by each persona's layout — the shell doesn't decide
// which routes a case-manager sees vs. an administrator. That keeps the
// shell generic and pushes role vocabulary to the surface that needs it.

export interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

interface AppShellProps {
  persona: ActingPersona;
  nav: NavSection[];
  children: ReactNode;
}

export function AppShell({ persona, nav, children }: AppShellProps) {
  return (
    <Flex direction="row" className="min-h-screen">
      <Sidebar persona={persona} nav={nav} />
      <Flex direction="column" className="flex-1 min-w-0 overflow-x-hidden">
        <Topbar persona={persona} />
        <Box className="flex-1 min-w-0">{children}</Box>
      </Flex>
    </Flex>
  );
}

function Sidebar({
  persona,
  nav,
}: {
  persona: ActingPersona;
  nav: NavSection[];
}) {
  return (
    <aside
      className="hidden md:flex w-60 shrink-0 flex-col border-r"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "#ffffff",
      }}
    >
      <div className="px-5 py-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)", fontSize: 15 }}
        >
          <Logomark />
          <span>IEP</span>
        </Link>
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          {personaRoleLabel(persona)} · {persona.displayName}
        </p>
      </div>
      <Separator size="4" style={{ background: "var(--shell-hairline)" }} />
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {nav.map((section) => (
          <div key={section.title} className="mb-5">
            <div
              className="px-2 pb-1.5 text-[10px] font-medium uppercase tracking-[0.12em]"
              style={{ color: "var(--shell-muted)" }}
            >
              {section.title}
            </div>
            <ul className="flex flex-col gap-px">
              {section.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-[#f4f4f7]"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    <item.icon size={15} strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <form
        action={switchPersona}
        className="px-4 py-3"
        style={{ borderTop: "1px solid var(--shell-hairline)" }}
      >
        <button
          type="submit"
          className="w-full text-left text-xs underline-offset-2 hover:underline"
          style={{ color: "var(--shell-muted)" }}
        >
          Switch persona
        </button>
      </form>
    </aside>
  );
}

function Topbar({ persona }: { persona: ActingPersona }) {
  return (
    <header
      className="flex h-14 items-center justify-between gap-3 px-4 md:px-6"
      style={{
        borderBottom: "1px solid var(--shell-hairline)",
        background: "#ffffff",
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* Mobile menu trigger — visual placeholder; sidebar drawer lifts later */}
        <Link
          href="/"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md md:hidden"
          style={{ color: "var(--shell-ink)", background: "#f4f4f7" }}
          aria-label="Open menu"
        >
          <Menu size={16} strokeWidth={1.75} />
        </Link>
        {/* Mobile logo (sidebar is hidden) */}
        <Link
          href="/"
          className="flex items-center gap-1.5 md:hidden"
          style={{ color: "var(--shell-ink)" }}
        >
          <Logomark />
        </Link>
        {/* Search pill on md+, icon-only on mobile. Visual-only for now;
            wires to a real search surface in a later batch. */}
        <button
          type="button"
          className="hidden md:flex min-w-0 max-w-md flex-1 items-center gap-2 rounded-md px-3 py-1.5"
          style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
          aria-label="Search"
        >
          <Search size={14} strokeWidth={1.75} />
          <span className="truncate text-sm">
            Search students, plans, threads…
          </span>
          <span
            className="ml-auto font-mono text-[11px]"
            style={{ color: "var(--shell-muted)" }}
          >
            ⌘K
          </span>
        </button>
        <button
          type="button"
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-md md:hidden"
          style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
          aria-label="Search"
        >
          <Search size={15} strokeWidth={1.75} />
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span
          className="hidden text-xs md:inline"
          style={{ color: "var(--shell-muted)" }}
        >
          Lincoln ISD · 2025–26
        </span>
        <div
          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium"
          style={{ background: "var(--shell-accent)", color: "#fff" }}
          aria-label={`${personaRoleLabel(persona)} profile`}
          title={persona.displayName}
        >
          {personaInitials(persona)}
        </div>
      </div>
    </header>
  );
}

function Logomark() {
  return (
    <span
      aria-hidden
      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px]"
      style={{
        background: "var(--shell-accent)",
        color: "#fff",
        letterSpacing: "0.06em",
      }}
    >
      ai
    </span>
  );
}

function personaInitials(persona: ActingPersona): string {
  const parts = persona.displayName.trim().split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return initials || "•";
}

function personaRoleLabel(persona: ActingPersona): string {
  switch (persona.kind) {
    case "case_manager":
      return "Case manager";
    case "teacher":
      return "Teacher";
    case "specialist":
      return "Specialist";
    case "administrator":
      return "Administrator";
    case "guardian":
      return "Parent";
    case "auditor":
      return "Auditor";
  }
}
