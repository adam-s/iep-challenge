/**
 * navSections — iter 74 admin-only visibility test.
 *
 * The "Admin" section (iter 71-73 admin-provisioning pages) is only
 * surfaced in the sidebar when the active persona is the
 * administrator. Non-admin personas (case_manager, family, teacher,
 * student, evaluator, auditor) see the rest of the sidebar but not
 * Admin entries. The pages themselves remain admin-gated server-side
 * — this is just the UX layer.
 *
 * Pre-iter-74 behavior (everyone sees the same nav for everyone
 * else) is preserved when `personaKind` is undefined or any non-
 * administrator value.
 */
import { describe, expect, it } from "vitest";
import { buildNavSections } from "./navSections.js";
import type { NavItemData } from "@plugin/ui";

const NAV_ITEMS: NavItemData[] = [
  {
    href: "/feed",
    label: "Feed",
    section: "App",
    order: 10,
  },
  {
    href: "/admin/people",
    label: "People",
    section: "Admin",
    order: 5,
  },
  {
    href: "/admin/students",
    label: "Students (admin)",
    section: "Admin",
    order: 6,
  },
];

describe("buildNavSections — iter 74 admin-only visibility", () => {
  it("hides Admin section for non-admin personas (case_manager)", () => {
    const sections = buildNavSections(NAV_ITEMS, {}, {}, "case_manager");
    const titles = sections.map((s) => s.title);
    expect(titles).not.toContain("Admin");
    expect(titles).toContain("App");
  });

  it("hides Admin section when personaKind is undefined (anonymous)", () => {
    const sections = buildNavSections(NAV_ITEMS, {}, {}, undefined);
    expect(sections.map((s) => s.title)).not.toContain("Admin");
  });

  it("shows Admin section only when personaKind === administrator", () => {
    const sections = buildNavSections(NAV_ITEMS, {}, {}, "administrator");
    const adminSection = sections.find((s) => s.title === "Admin");
    expect(adminSection).toBeDefined();
    expect(adminSection?.items.map((i) => i.href).sort()).toEqual([
      "/admin/people",
      "/admin/students",
    ]);
  });

  it("hides Admin section for every other directory persona-kind", () => {
    for (const kind of [
      "family",
      "special_ed_teacher",
      "gen_ed_teacher",
      "evaluator",
      "auditor",
      "student",
      "related_service_provider",
    ]) {
      const sections = buildNavSections(NAV_ITEMS, {}, {}, kind);
      expect(
        sections.map((s) => s.title),
        `kind=${kind} should not see Admin`,
      ).not.toContain("Admin");
    }
  });
});

describe("buildNavSections — UX4 per-item visibleTo", () => {
  const ITEMS: NavItemData[] = [
    { href: "/today", label: "Today", section: "App", order: 10 },
    {
      href: "/meetings",
      label: "Meetings",
      section: "App",
      order: 30,
      visibleTo: [
        "case_manager",
        "special_ed_teacher",
        "administrator",
        "auditor",
      ],
    },
    {
      href: "/compliance",
      label: "Compliance",
      section: "App",
      order: 50,
      visibleTo: ["administrator", "auditor"],
    },
  ];

  it("renders all visibleTo items for an allowlisted persona", () => {
    const sections = buildNavSections(ITEMS, {}, {}, "administrator");
    const labels = sections
      .flatMap((s) => s.items)
      .map((i) => i.label);
    expect(labels).toContain("Today");
    expect(labels).toContain("Meetings");
    expect(labels).toContain("Compliance");
  });

  it("hides visibleTo items for a disallowed persona (family)", () => {
    const sections = buildNavSections(ITEMS, {}, {}, "family");
    const labels = sections
      .flatMap((s) => s.items)
      .map((i) => i.label);
    expect(labels).toContain("Today");
    expect(labels).not.toContain("Meetings");
    expect(labels).not.toContain("Compliance");
  });

  it("hides visibleTo items when personaKind is undefined", () => {
    const sections = buildNavSections(ITEMS, {}, {});
    const labels = sections
      .flatMap((s) => s.items)
      .map((i) => i.label);
    // Items WITHOUT visibleTo still render anonymously.
    expect(labels).toContain("Today");
    // Items WITH visibleTo are hidden when no persona is active.
    expect(labels).not.toContain("Meetings");
    expect(labels).not.toContain("Compliance");
  });

  it("respects visibleTo independently of section-level admin gating", () => {
    // case_manager is in Meetings.visibleTo but NOT in
    // Compliance.visibleTo — should see Meetings, not Compliance.
    const sections = buildNavSections(ITEMS, {}, {}, "case_manager");
    const labels = sections
      .flatMap((s) => s.items)
      .map((i) => i.label);
    expect(labels).toContain("Meetings");
    expect(labels).not.toContain("Compliance");
  });
});
