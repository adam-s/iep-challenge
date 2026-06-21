/**
 * Root layout — the only layout file in the host. Mounts the
 * `<AppShell>` chrome (sidebar + topbar) once around the catch-all,
 * resolves nav items from the plugin extension registry, and wires
 * the client-side providers (`<ServerActionProvider>`,
 * `<RouteRefProvider>`). All page rendering happens in the
 * catch-all at `app/[[...path]]/page.tsx`.
 */
import type { CSSProperties, ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { Theme } from "@radix-ui/themes";
import "@radix-ui/themes/styles.css";

/**
 * Iter 4 (IEP product loop): Geist Sans + Geist Mono wired via
 * next/font/google. The visualization strategy commits to this
 * font pair as the canonical typography for the product
 * (Editorial Minimalism, matches the parent CLAUDE.md aesthetic).
 * Exposed as CSS variables; globals.css consumes them as the
 * primary family before falling back to system fonts.
 *
 * `display: "swap"` so the first paint uses the system stack and
 * the swap is invisible on second paint (avoids invisible-text
 * flash). Both fonts subset to latin to keep the bundle tight.
 */
const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});
import {
  AppShell,
  RealtimeToast,
  RouteRefProvider,
  ServerActionProvider,
  navItemDataRef,
  pageHelpDataRef,
} from "@plugin/ui";
import { getHost } from "@/boot";
import { buildNavSections } from "@/navSections";
import { computeNavBadges } from "@/navBadges";
import { runServerAction } from "./actions";
import { TopbarPersonaSwitcher } from "./TopbarPersonaSwitcher";
import { HelpDrawerSlot } from "./HelpDrawerSlot";
import { CommandPalette, type CommandPaletteIndex } from "./CommandPalette";
import { meetingsApiRef, getMeetingsStore } from "@plugin/plugin-meetings";
import "./globals.css";

// Iter 26: product-grade brand for the interactive VC prototype.
// The label is intentionally descriptive ("IEP coordination") not a
// brand name — the project does not yet have a name per the parent
// CLAUDE.md ("use a neutral placeholder"). Swap when ready.
// Iter 36: extended metadata for shareable demo links — title
// template puts the page title in front of the brand for browser
// tab readability; OpenGraph payload for social previews.
export const metadata = {
  title: {
    default: "IEP coordination",
    template: "%s · IEP coordination",
  },
  description:
    "Calendly + Slack for IEP teams. A coordination layer for meetings, notices, decisions, and consent — designed for the persona on the other side of the screen.",
  openGraph: {
    title: "IEP coordination",
    description:
      "A coordination layer for IEP meetings, notices, decisions, and consent — designed for the persona on the other side of the screen.",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}): Promise<React.ReactElement> {
  const { auth, instance, routeBindings, source } = await getHost();
  // Iter 36: pull district name + school year from merged config so
  // the topbar label isn't hardcoded. Falls back gracefully if the
  // config section is missing or malformed.
  let districtLabel = "Lincoln Elementary · 2025–26";
  try {
    const district = (await source.read({ id: "district" })) as
      | { name?: unknown; schoolYearLabel?: unknown }
      | undefined;
    if (
      district !== undefined &&
      typeof district.name === "string" &&
      typeof district.schoolYearLabel === "string"
    ) {
      districtLabel = `${district.name} · ${district.schoolYearLabel}`;
    }
  } catch {
    // keep fallback
  }
  const cookieStore = await cookies();
  // Iter 75: pathname from the host's middleware-set x-pathname
  // header, used to highlight the active sidebar item. Falls back
  // to undefined (no active state) when the header isn't present
  // (e.g. running tests without the middleware).
  const hdrs = await headers();
  const currentPath = hdrs.get("x-pathname") ?? undefined;
  const cookieAdapter = {
    cookies: {
      get(name: string) {
        const c = cookieStore.get(name);
        return c === undefined ? undefined : { value: c.value };
      },
    },
  };
  const current = await auth.getCurrentPersona(cookieAdapter);
  const options = await auth.listAvailablePersonas();

  instance.extensionRegistry.resolve();
  const navItems = instance.extensionRegistry.childrenOf(
    "nav:core/app",
    "items",
    navItemDataRef,
  );
  // Iter 44: compute per-persona nav badge counts. Each badge
  // is a (count, tone) pair keyed by URL. Server-rendered fresh
  // per request so they reflect the current data + persona scope.
  const badges = await computeNavBadges(instance, current);
  const sections = buildNavSections(
    navItems,
    routeBindings,
    badges,
    current?.kind,
  );
  // Iter 46: build the command-palette index. Pure read; serializable
  // (passed to client CommandPalette as props).
  const meetingsApi = instance.apiRegistry.get(meetingsApiRef);
  const store = getMeetingsStore();
  const commandIndex: CommandPaletteIndex = {
    students: store
      .listStudentIds()
      .map((id) => {
        const s = store.getStudent(id);
        if (s === undefined) return null;
        return {
          id: s.id,
          displayName: `${s.firstName} ${s.lastName}`,
          grade: s.grade ?? null,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    meetings: meetingsApi
      .listMeetingIds()
      .map((id) => {
        const m = meetingsApi.getMeeting(id);
        if (m === undefined) return null;
        const s = store.getStudent(m.studentId);
        const studentName =
          s !== undefined ? `${s.firstName} ${s.lastName}` : m.studentId;
        return { id: m.id, studentName, state: m.state };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .sort((a, b) => a.studentName.localeCompare(b.studentName)),
  };
  // Iter 29: collect plugin-contributed page-help blocks. Pass to
  // the client HelpDrawerSlot which picks the matching block by
  // current pathname + persona kind.
  const helpBlocks = instance.extensionRegistry.childrenOf(
    "help:core/pages",
    "blocks",
    pageHelpDataRef,
  );

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body>
        {/* iter 79u: Radix Themes sets --default-font-family on its
            own .radix-themes selector with higher specificity than
            globals.css. The inline style here wins by inline-style
            specificity, so every descendant of <Theme> renders in
            Geist Sans / Geist Mono instead of Radix's system stack. */}
        <Theme
          accentColor="indigo"
          grayColor="slate"
          scaling="100%"
          panelBackground="solid"
          style={
            {
              "--default-font-family":
                "var(--font-geist-sans), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Apple Color Emoji', 'Segoe UI Emoji'",
              "--code-font-family":
                "var(--font-geist-mono), ui-monospace, 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'Liberation Mono', 'Courier New', monospace",
            } as CSSProperties
          }
        >
          <ServerActionProvider runner={runServerAction}>
            <RouteRefProvider bindings={routeBindings}>
              <AppShell
                sections={sections}
                {...(currentPath !== undefined ? { currentPath } : {})}
                brand={{
                  label: "IEP coordination",
                  tagline: "for the team and the family",
                }}
                searchPlaceholder="Search…"
                searchSlot={<CommandPalette index={commandIndex} />}
                helpSlot={
                  <HelpDrawerSlot
                    blocks={[...helpBlocks]}
                    {...(current?.kind !== undefined
                      ? { personaKind: current.kind }
                      : {})}
                    {...(current?.displayName !== undefined
                      ? { personaName: current.displayName }
                      : {})}
                  />
                }
                topbarSlot={
                  <>
                    <span
                      className="hidden text-xs md:inline text-muted"
                      
                    >
                      {districtLabel}
                    </span>
                    <TopbarPersonaSwitcher
                      current={current}
                      options={[...options]}
                    />
                  </>
                }
              >
                {children}
              </AppShell>
              {/* Iter 32: visible proof the realtime bus is live.
                 Toast slides in from the right whenever a meetings
                 event lands; auto-dismisses after 5s. */}
              <RealtimeToast />
            </RouteRefProvider>
          </ServerActionProvider>
        </Theme>
      </body>
    </html>
  );
}
