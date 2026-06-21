/**
 * /admin/:section — generic editor for any plugin-contributed
 * config section. Resolves the schema + the merged value through
 * the host's instance, then delegates to AdminFormClient.
 *
 * Host-owned page (D.13). The section id comes from the catch-all's
 * matched params.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { describeForm, PageHeader, type PageRenderContext } from "@plugin/ui";
import { notFound } from "@plugin/runtime";
import { getHost } from "../boot.js";
import { AdminFormClient } from "./AdminFormClient.js";

export async function AdminSectionPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const section = ctx.params["section"];
  if (section === undefined) notFound();
  const { instance } = await getHost();

  const ownerPlugin = instance.plugins.find(
    (p) => p.contributes.sections?.[section] !== undefined,
  );
  if (ownerPlugin === undefined) {
    notFound();
  }
  const sections = ownerPlugin.contributes.sections;
  if (sections === undefined) notFound();
  const schemaNode = sections[section];
  if (schemaNode === undefined) notFound();

  const descriptor = describeForm(
    schemaNode as Parameters<typeof describeForm>[0],
  );

  const merged = await instance.resolver.layers();
  const value = (merged.value as Record<string, unknown>)[section];
  const sectionPrefix = `.${section}`;
  const provenance = Array.from(merged.provenance.entries()).filter(([key]) =>
    key === sectionPrefix ||
    key.startsWith(`${sectionPrefix}.`) ||
    key.startsWith(`${sectionPrefix}[`),
  );

  const serverActionNames = instance.serverActionRegistry
    .list()
    .filter((entry) => entry.pluginId === ownerPlugin.id)
    .map((entry) => entry.qualifiedName);

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <PageHeader
        title={section}
        description={`Contributed by ${ownerPlugin.id} plugin. Layered config flows federal → district through the Resolver; click a field to set a district override.`}
      />
      <p className="text-sm">
        <Link
          href="/admin"
          className="text-accent"
        >
          ← admin
        </Link>
      </p>
      <AdminFormClient
        section={section}
        descriptor={descriptor}
        initialValue={value}
        provenance={provenance}
        serverActionNames={serverActionNames}
      />
    </div>
  );
}
