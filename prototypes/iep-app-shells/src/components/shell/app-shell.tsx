import Link from "next/link";
import { Box, Flex, Separator } from "@radix-ui/themes";
import {
  Activity,
  Building2,
  CalendarDays,
  CheckSquare,
  FilePen,
  FileSpreadsheet,
  FolderTree,
  Heart,
  Inbox,
  KanbanSquare,
  LayoutDashboard,
  LayoutTemplate,
  LogIn,
  Menu,
  MessagesSquare,
  Search,
  Settings,
  Sparkles,
  Timer,
  Users,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
};

type NavSection = {
  title: string;
  items: NavItem[];
};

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
      { href: "/file", label: "Cumulative file", icon: FolderTree },
      { href: "/admin/compliance", label: "District lens", icon: Building2 },
    ],
  },
  {
    title: "Apps",
    items: [
      { href: "/mail", label: "Mail", icon: Inbox },
      { href: "/chat", label: "Chat", icon: MessagesSquare },
      { href: "/kanban", label: "Tasks", icon: KanbanSquare },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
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

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Flex direction="row" className="min-h-screen">
      <Sidebar />
      <Flex direction="column" className="flex-1 min-w-0 overflow-x-hidden">
        <Topbar />
        <Box className="flex-1 min-w-0">{children}</Box>
      </Flex>
    </Flex>
  );
}

function Sidebar() {
  return (
    <aside
      className="hidden md:flex w-60 shrink-0 flex-col border-r"
      style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
    >
      <div className="px-5 py-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)", fontSize: 15 }}
        >
          <span
            aria-hidden
            className="inline-flex h-6 w-6 items-center justify-center rounded-md"
            style={{
              background: "var(--shell-accent)",
              color: "#fff",
              fontSize: 11,
              letterSpacing: "0.06em",
            }}
          >
            ai
          </span>
          <span>app shells</span>
        </Link>
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)", letterSpacing: 0 }}
        >
          motif catalog · v0
        </p>
      </div>
      <Separator size="4" style={{ background: "var(--shell-hairline)" }} />
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {sections.map((section) => (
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
      <div
        className="px-4 py-3 text-xs"
        style={{
          borderTop: "1px solid var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        <p>
          A reference garden — not a shipped app. Walk through the rooms; pull
          motifs into <code>apps/</code> as they earn their keep.
        </p>
      </div>
    </aside>
  );
}

function Topbar() {
  return (
    <header
      className="flex h-14 items-center justify-between gap-3 px-4 md:px-6"
      style={{ borderBottom: "1px solid var(--shell-hairline)", background: "#ffffff" }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* Mobile menu trigger — purely visual in this prototype */}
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
          <span
            aria-hidden
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px]"
            style={{ background: "var(--shell-accent)", color: "#fff", letterSpacing: "0.06em" }}
          >
            ai
          </span>
        </Link>
        {/* Search — full pill on md+, icon-only on mobile */}
        <button
          className="hidden md:flex min-w-0 max-w-md flex-1 items-center gap-2 rounded-md px-3 py-1.5"
          style={{
            background: "#f4f4f7",
            color: "var(--shell-muted)",
          }}
          aria-label="Search"
        >
          <Search size={14} strokeWidth={1.75} />
          <span className="truncate text-sm">Search students, forms, threads…</span>
          <span
            className="ml-auto font-mono text-[11px]"
            style={{ color: "var(--shell-muted)" }}
          >
            ⌘K
          </span>
        </button>
        <button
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
          Lincoln Elementary · 2025–26
        </span>
        <div
          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium"
          style={{
            background: "var(--shell-accent)",
            color: "#fff",
          }}
          aria-label="Case manager profile"
        >
          AR
        </div>
      </div>
    </header>
  );
}
