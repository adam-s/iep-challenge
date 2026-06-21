import { Suspense } from "react";
import { GraphExplorer } from "@/components/graph/GraphExplorer";
import { getActingPersona } from "@/lib/rights/persona";

export default async function GraphPage() {
  const persona = await getActingPersona();
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={null}>
        <GraphExplorer personaKey={persona.personId} />
      </Suspense>
    </div>
  );
}

export const dynamic = "force-dynamic";
