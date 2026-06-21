/**
 * AppShell — chrome that wraps every persona surface.
 *
 * Lifted from prototypes/iep-app-shells/src/components/shell/app-shell.tsx.
 * Same Tailwind 4 + Radix Themes + Geist Sans/Mono aesthetic; same
 * CSS vars (--shell-canvas, --shell-ink, --shell-muted, --shell-hairline,
 * --shell-accent). The framework version is data-driven: nav sections +
 * topbar slot come in as props from the extension tree, so plugins
 * contribute pages/nav without touching the shell.
 *
 * Three components:
 *   AppShell    — sidebar + topbar + main; takes `nav` and `topbar` slots
 *   Sidebar     — sections + nav items (data-driven)
 *   Topbar      — branded header with topbarSlot for the persona switcher
 *
 * The shell intentionally does not import @plugin/runtime — it's a
 * pure-React component family. apps/host wires it to the registry.
 */
import type { ComponentType, ReactNode } from "react";
import { Box, Flex } from "@radix-ui/themes";
import { Search, Compass } from "lucide-react";
import { MobileSidebar } from "./MobileSidebar.js";
import { Eyebrow } from "./primitives/Eyebrow.js";

export interface SidebarItem {
  readonly href: string;
  readonly label: string;
  readonly icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
  /**
   * Iter 44: optional badge value rendered next to the label.
   * Numeric (count) or string (status). Counts of 0 are rendered
   * as nothing (no badge); strings always render.
   */
  readonly badge?: number | string;
  /** Color hint for the badge: "accent" (default) or "warn" / "danger". */
  readonly badgeTone?: "accent" | "warn" | "danger";
}

export interface SidebarSection {
  readonly title: string;
  readonly items: readonly SidebarItem[];
}

export interface AppShellProps {
  readonly brand?: { label: string; href?: string; tagline?: string };
  readonly sections: readonly SidebarSection[];
  /**
   * Iter 75: current request pathname used to highlight the active
   * sidebar item. Pass through from the host layout (Next:
   * `headers().get("x-pathname")` or the layout's matched route).
   * Omit on routes that have no canonical active item.
   */
  readonly currentPath?: string;
  /** Right-side topbar slot — typically the PersonaSwitcher + school/year label. */
  readonly topbarSlot?: ReactNode;
  /** Iter 29: optional help-drawer slot, rendered to the LEFT of the
   *  topbarSlot. Typically the HelpDrawer client component. */
  readonly helpSlot?: ReactNode;
  /**
   * Iter 46: optional client component replacing the topbar search
   * bar. When provided, takes the slot the static search div
   * occupies; when omitted, the static placeholder renders.
   */
  readonly searchSlot?: ReactNode;
  /** Topbar search placeholder text. */
  readonly searchPlaceholder?: string;
  readonly children: ReactNode;
}

const DEFAULT_BRAND = { label: "plugin/host", href: "/", tagline: "plugin-first framework" };

export function AppShell(props: AppShellProps): ReactNode {
  const brand = props.brand ?? DEFAULT_BRAND;
  return (
    <Flex direction="row" className="min-h-screen">
      <Sidebar
        brand={brand}
        sections={props.sections}
        {...(props.currentPath !== undefined
          ? { currentPath: props.currentPath }
          : {})}
      />
      <Flex direction="column" className="flex-1 min-w-0 overflow-x-hidden">
        <Topbar
          brand={brand}
          sections={props.sections}
          slot={props.topbarSlot}
          {...(props.helpSlot !== undefined ? { helpSlot: props.helpSlot } : {})}
          {...(props.searchSlot !== undefined
            ? { searchSlot: props.searchSlot }
            : {})}
          {...(props.searchPlaceholder !== undefined
            ? { searchPlaceholder: props.searchPlaceholder }
            : {})}
        />
        <Box className="flex-1 min-w-0">{props.children}</Box>
      </Flex>
    </Flex>
  );
}

// Iter 48: Luma-inspired dark sidebar. Tokens declared in
// tokens.css (--ui-sidebar-*) so the lint rule that forbids hex
// in JSX is satisfied + the palette is discoverable in one place.

function Sidebar(props: {
  brand: { label: string; href?: string; tagline?: string };
  sections: readonly SidebarSection[];
  currentPath?: string;
}): ReactNode {
  // Iter 75: longest-prefix match on currentPath so /admin/people
  // highlights "People", /students/s1 highlights "Students", etc.
  // Exact match wins over prefix match.
  const isActive = (href: string): boolean => {
    const path = props.currentPath;
    if (path === undefined) return false;
    if (path === href) return true;
    // Treat "/admin/people/123" as still under "/admin/people" — but
    // don't let "/foo" highlight "/" (the root special case).
    if (href === "/") return path === "/";
    return path.startsWith(`${href}/`);
  };
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col bg-sidebar-bg text-sidebar-ink">
      <div className="px-5 py-4">
        <a
          href={props.brand.href ?? "/"}
          className="inline-flex items-center gap-2.5 text-meta font-semibold tracking-tight text-sidebar-ink-strong"
        >
          <span
            aria-hidden
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-surface"
          >
            <Compass size={15} strokeWidth={2.25} />
          </span>
          <span>{props.brand.label}</span>
        </a>
        {props.brand.tagline !== undefined && (
          <p className="mt-1 text-label text-sidebar-muted">
            {props.brand.tagline}
          </p>
        )}
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {props.sections.map((section) => (
          <div key={section.title} className="mb-5">
            <Eyebrow tone="sidebar" as="div" className="px-2 pb-2">
              {section.title}
            </Eyebrow>
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                // Iter 44: badge rendering. Numeric 0 hides;
                // strings always show. Tone defaults to accent.
                const showBadge =
                  item.badge !== undefined &&
                  !(typeof item.badge === "number" && item.badge === 0);
                const tone = item.badgeTone ?? "accent";
                // Iter 48: badge tones tuned for the dark sidebar
                // — solid pills with bright fg so they read against
                // the navy bg.
                const badgeBgClass =
                  tone === "danger"
                    ? "bg-sidebar-badge-danger"
                    : tone === "warn"
                      ? "bg-sidebar-badge-warn"
                      : "bg-accent";
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      data-nav-item={item.href}
                      data-nav-active={active ? "true" : undefined}
                      aria-current={active ? "page" : undefined}
                      className={[
                        "group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-body transition-colors hover:bg-sidebar-bg-elev",
                        active
                          ? "bg-sidebar-bg-elev font-medium text-sidebar-ink-strong"
                          : "font-normal text-sidebar-ink",
                      ].join(" ")}
                    >
                      {/* Iter 75: 2px accent bar on the active item. */}
                      {active && (
                        <span
                          aria-hidden
                          className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-accent"
                        />
                      )}
                      {Icon !== undefined && (
                        <span
                          aria-hidden
                          className={`inline-flex ${active ? "text-sidebar-ink-strong" : "text-sidebar-muted"}`}
                        >
                          <Icon size={16} strokeWidth={1.75} />
                        </span>
                      )}
                      <span className="flex-1">{item.label}</span>
                      {showBadge && (
                        <span
                          data-nav-badge
                          className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-micro font-semibold leading-none text-surface ${badgeBgClass}`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}

function Topbar(props: {
  brand: { label: string; href?: string; tagline?: string };
  sections: readonly SidebarSection[];
  slot: ReactNode;
  helpSlot?: ReactNode;
  searchSlot?: ReactNode;
  searchPlaceholder?: string;
}): ReactNode {
  const placeholder = props.searchPlaceholder ?? "Search…";
  return (
    <header className="flex h-14 items-center justify-between gap-3 border-b border-hairline bg-surface px-4 md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* Iter 38 fix: strip icon function refs before passing to
            the client MobileSidebar — React function components
            can't cross the RSC boundary as props (same root cause
            as the original Sidebar fix in iter 28). Mobile nav
            stays text-only; sidebar on desktop keeps its icons. */}
        <MobileSidebar
          brand={props.brand}
          sections={props.sections.map((s) => ({
            title: s.title,
            items: s.items.map((it) => ({
              href: it.href,
              label: it.label,
            })),
          }))}
        />
        <a
          href={props.brand.href ?? "/"}
          className="flex items-center gap-1.5 text-ink md:hidden"
        >
          <span
            aria-hidden
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-accent text-surface"
          >
            <Compass size={14} strokeWidth={2} />
          </span>
        </a>
        {props.searchSlot ?? (
          <div className="hidden md:flex min-w-0 max-w-md flex-1 items-center gap-2 rounded-md bg-canvas-soft-2 px-3 py-1.5 text-muted">
            <Search size={14} strokeWidth={1.75} />
            <span className="truncate text-body">{placeholder}</span>
            <span className="ml-auto font-mono text-label text-muted">⌘K</span>
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {props.helpSlot}
        {props.slot}
      </div>
    </header>
  );
}
