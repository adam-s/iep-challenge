/**
 * Assemble sidebar nav sections from the plugin-contributed
 * `NavItemData` graph. Pure data-mapping; lifted out of
 * `app/layout.tsx` in D.15 so the layout file stays under 80 LOC.
 *
 * Each plugin contributes nav items via `NavItemBlueprint.create`;
 * the extension registry walks them at boot. The host shapes the
 * grouping (section order, item order within a section) here, then
 * resolves each item's `routeRef` to a URL via `RouteBindings`.
 */
import {
  type NavItemData,
  type RouteBinding,
  type RouteBindings,
  type SidebarSection,
} from "@plugin/ui";

// Section order: App → Meetings → Admin → Config → System → Plugins → others.
const SECTION_ORDER = [
  "Workspace",
  "App",
  "Meetings",
  "Admin",
  "Config",
  "System",
  "Plugins",
] as const;

/**
 * Iter 74: sections only the administrator persona may see in the
 * sidebar. The pages themselves are still admin-gated server-side
 * (the page-level + handler-level checks in /admin/people,
 * /admin/students); this gate is the UX layer so non-admin personas
 * don't see entries they can't use anyway.
 */
const ADMIN_ONLY_SECTIONS: ReadonlySet<string> = new Set(["Admin"]);

/**
 * Iter 47: sections we hide from the sidebar entirely.
 *
 * The Config / System / Meetings(config) sections are admin-level
 * schema editors carried over from the framework demo days
 * (audiences, templates, routing, directory, district config,
 * roles, factors, meeting gates, PWN fields, timelines, terminology,
 * citations). They're either placeholder stubs or low-traffic
 * schema editors no one navigates to during normal work — they
 * make the sidebar feel like an engineer dashboard instead of a
 * product.
 *
 * Pages remain reachable by URL (/admin/<section>) for the rare
 * config edit; they just stop advertising themselves in the
 * sidebar. If we need them surfaced later, a single "Admin"
 * entry pointing at /admin (the index page) is the cleaner move.
 */
const HIDDEN_SECTIONS: ReadonlySet<string> = new Set([
  "Config",
  "System",
  "Meetings",
]);

/**
 * Iter 44: a per-href map of badge values + tones. Computed by the
 * host layout per-request based on the active persona + the current
 * api state (clocks-at-risk count, unread thread count, etc).
 * Empty map = no badges shown.
 */
export interface NavBadges {
  readonly [href: string]: {
    readonly badge: number | string;
    readonly tone?: "accent" | "warn" | "danger";
  };
}

export function buildNavSections(
  items: readonly NavItemData[],
  bindings: RouteBindings,
  badges: NavBadges = {},
  /** Iter 74: the active persona's kind, used to gate
   *  ADMIN_ONLY_SECTIONS. Pass `undefined` to behave like a non-
   *  admin (the safer default for anonymous routes). */
  personaKind?: string,
): readonly SidebarSection[] {
  const isAdmin = personaKind === "administrator";
  const byTitle = new Map<string, NavItemData[]>();
  for (const item of items) {
    const title = item.section ?? "Plugins";
    // Iter 47: drop items that belong to a hidden admin section.
    if (HIDDEN_SECTIONS.has(title)) continue;
    // Iter 74: admin-only sections are visible only when the active
    // persona is the administrator. Page-level + handler-level gates
    // still enforce access; this is the UX layer.
    if (ADMIN_ONLY_SECTIONS.has(title) && !isAdmin) continue;
    // UX4: per-item persona allowlist. When `visibleTo` is set on
    // the NavItemBlueprint, only render the item when the active
    // persona's kind is in the set. Items without `visibleTo` stay
    // visible to every persona (pre-UX4 behavior).
    if (item.visibleTo !== undefined) {
      if (personaKind === undefined) continue;
      if (!item.visibleTo.includes(personaKind)) continue;
    }
    const bucket = byTitle.get(title) ?? [];
    bucket.push(item);
    byTitle.set(title, bucket);
  }
  for (const bucket of byTitle.values()) {
    bucket.sort((a, b) => {
      const ao = a.order ?? 100;
      const bo = b.order ?? 100;
      if (ao !== bo) return ao - bo;
      return a.label.localeCompare(b.label);
    });
  }
  const ordered = [...byTitle.entries()].sort((a, b) => {
    const ai = SECTION_ORDER.indexOf(a[0] as (typeof SECTION_ORDER)[number]);
    const bi = SECTION_ORDER.indexOf(b[0] as (typeof SECTION_ORDER)[number]);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a[0].localeCompare(b[0]);
  });
  return ordered.map(([title, bucket]) => ({
    title,
    items: bucket.map((it) => {
      const href = resolveNavHref(it, bindings);
      const badgeSpec = badges[href];
      const item: SidebarSection["items"][number] = {
        href,
        label: it.label,
        ...(it.icon !== undefined ? { icon: it.icon } : {}),
        ...(badgeSpec !== undefined
          ? {
              badge: badgeSpec.badge,
              ...(badgeSpec.tone !== undefined
                ? { badgeTone: badgeSpec.tone }
                : {}),
            }
          : {}),
      };
      return item;
    }),
  }));
}

function resolveNavHref(it: NavItemData, bindings: RouteBindings): string {
  if (it.routeRef !== undefined) {
    const binding: RouteBinding | undefined = bindings[it.routeRef.id];
    if (binding === undefined) {
      throw new Error(
        `nav-item "${it.label}" references unbound routeRef "${it.routeRef.id}" — add it to the host's ROUTE_BINDINGS`,
      );
    }
    return typeof binding === "function" ? binding({}) : binding;
  }
  if (it.href !== undefined) return it.href;
  throw new Error(
    `nav-item "${it.label}" has neither routeRef nor href`,
  );
}
