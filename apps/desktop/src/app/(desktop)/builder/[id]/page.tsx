import { notFound } from "next/navigation";
import { getTemplate } from "@/lib/db/queries";
import { BuilderClient } from "./builder-client";

export const dynamic = "force-dynamic";

export default async function BuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const template = getTemplate(id);
  if (!template) notFound();

  return (
    <BuilderClient
      template={{
        id: template.id,
        name: template.name,
        items: template.items,
      }}
    />
  );
}
