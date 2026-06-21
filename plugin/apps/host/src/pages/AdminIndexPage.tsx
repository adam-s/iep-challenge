/**
 * /admin — admin landing (iter 79b.2 — migrated to ListWorkspace).
 *
 * Lists every config section grouped by the plugin that owns it, with
 * the dev persona switcher promoted at top.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Card,
  ListWorkspace,
  WidgetCard,
  WidgetStatRow,
  type PageRenderContext,
} from "@plugin/ui";
import { getHost } from "../boot.js";

export async function AdminIndexPage(
  _ctx: PageRenderContext,
): Promise<ReactNode> {
  const { instance } = await getHost();
  const groups = new Map<string, string[]>();
  for (const plugin of instance.plugins) {
    const sections = Object.keys(plugin.contributes.sections ?? {});
    if (sections.length === 0) continue;
    groups.set(plugin.id, sections.sort());
  }
  const totalSections = [...groups.values()].reduce(
    (acc, s) => acc + s.length,
    0,
  );

  return (
    <ListWorkspace
      titleBar={{
        icon: "🛠",
        title: "Admin",
        meta: (
          <span>
            {String(groups.size)} plugin{groups.size === 1 ? "" : "s"} ·
            {" "}{String(totalSections)} config section
            {totalSections === 1 ? "" : "s"} · layered federal → state →
            district through the framework Resolver.
          </span>
        ),
        actions: (
          <Link
            href="/admin/persona"
            className="inline-flex items-center rounded-md px-3 py-1.5 font-medium"
            style={{
              background: "var(--ui-accent)",
              color: "var(--ui-surface)",
              fontSize: "var(--ui-text-meta)",
            }}
          >
            Switch persona →
          </Link>
        ),
      }}
      centerVariant="raw"
      right={
        <WidgetCard title="Schema stats">
          <ul className="flex flex-col gap-2">
            <WidgetStatRow
              label="Plugins with config"
              value={String(groups.size)}
            />
            <WidgetStatRow
              label="Total sections"
              value={String(totalSections)}
            />
          </ul>
        </WidgetCard>
      }
      center={
        <div className="flex flex-col gap-5">
          {[...groups.entries()].map(([pluginId, sections]) => (
            <section key={pluginId} className="flex flex-col gap-2">
              <h2
                className="font-medium uppercase"
                style={{
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-label)",
                  letterSpacing: "var(--ui-tracking-eyebrow)",
                }}
              >
                {pluginId}
              </h2>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                {sections.map((section) => (
                  <li key={section}>
                    <Card hoverable className="block">
                      <Link
                        href={`/admin/${section}`}
                        className="block px-4 py-2.5"
                      >
                        <span
                          className="font-medium"
                          style={{
                            color: "var(--ui-ink)",
                            fontSize: "var(--ui-text-meta)",
                          }}
                        >
                          {section}
                        </span>
                      </Link>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      }
    />
  );
}
