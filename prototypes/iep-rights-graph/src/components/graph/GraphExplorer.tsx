"use client";

import { useQuery } from "@tanstack/react-query";
import {
  useRouter,
  useSearchParams,
  usePathname,
} from "next/navigation";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GraphCanvas } from "@/components/graph/GraphCanvas";
import type {
  EdgePredicate,
  GraphEdge,
  GraphNode,
  LayoutedGraphNode,
  NodeKind,
} from "@/types/graph";

const PREDICATE_OPTIONS: EdgePredicate[] = [
  "HAS_ROLE",
  "GUARDIAN_OF",
  "TEACHES",
  "ENROLLED_IN",
  "MEMBER_OF",
  "PROVIDES_SERVICE_TO",
  "CASE_MANAGES",
  "HAS_ACTIVE_IEP",
  "CONTAINS",
  "RESPONSIBLE_FOR",
  "MUST_BE_INFORMED_OF",
];

interface GraphResponse {
  persona: { kind: string; displayName: string };
  focal: LayoutedGraphNode | null;
  nodes: LayoutedGraphNode[];
  edges: GraphEdge[];
  hitNodeCap: boolean;
}

export function GraphExplorer({ personaKey }: { personaKey?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const focal = params.get("focal"); // "kind:id"
  const depth = params.get("depth") ?? "2";
  const predicateCsv = params.get("predicates") ?? "";
  const asOf = params.get("asOf") ?? "";

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null || value === "") next.delete(key);
    else next.set(key, value);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const focalKind: NodeKind | undefined = focal?.includes(":")
    ? (focal.split(":")[0] as NodeKind)
    : undefined;
  const focalId: string | undefined = focal?.includes(":")
    ? focal.split(":")[1]
    : undefined;

  const { data, isLoading, error } = useQuery<GraphResponse>({
    queryKey: [
      "graph",
      { personaKey, focalKind, focalId, depth, predicateCsv, asOf },
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (focalKind) qs.set("focalKind", focalKind);
      if (focalId) qs.set("focalId", focalId);
      qs.set("depth", depth);
      if (predicateCsv) qs.set("predicates", predicateCsv);
      if (asOf) qs.set("asOf", asOf);
      const res = await fetch(`/api/graph?${qs.toString()}`);
      if (!res.ok) throw new Error(`graph fetch failed: ${res.status}`);
      return res.json();
    },
  });

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  const togglePredicate = (p: EdgePredicate) => {
    const cur = new Set(predicateCsv ? predicateCsv.split(",") : []);
    if (cur.has(p)) cur.delete(p);
    else cur.add(p);
    updateParam("predicates", [...cur].join(","));
  };

  const focusOn = (node: GraphNode) => {
    updateParam("focal", `${node.kind}:${node.id}`);
    setSelectedNode(null);
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Depth</span>
          <select
            value={depth}
            onChange={(e) => updateParam("depth", e.target.value)}
            className="h-8 rounded-md border bg-background px-2 text-sm"
            aria-label="Graph depth"
          >
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">As of</span>
          <input
            type="date"
            value={asOf}
            onChange={(e) => updateParam("asOf", e.target.value)}
            className="h-8 rounded-md border bg-background px-2 text-sm"
            aria-label="As of date"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {data?.persona && (
            <span className="text-xs text-muted-foreground">
              Acting as {data.persona.displayName}
            </span>
          )}
          {data?.hitNodeCap && (
            <Badge variant="outline">node cap reached</Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b bg-muted/30 px-4 py-2">
        {PREDICATE_OPTIONS.map((p) => {
          const active = predicateCsv.includes(p);
          return (
            <button
              key={p}
              onClick={() => togglePredicate(p)}
              className={`rounded-md border px-2 py-1 font-mono text-[10px] tracking-tight transition-colors ${
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-muted-foreground hover:bg-accent"
              }`}
            >
              {p}
            </button>
          );
        })}
        {predicateCsv && (
          <button
            onClick={() => updateParam("predicates", null)}
            className="rounded-md border border-border bg-background px-2 py-1 text-[10px] text-muted-foreground hover:bg-accent"
          >
            clear
          </button>
        )}
      </div>

      <div className="relative flex-1">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            Loading subgraph…
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-destructive">
            Failed to load graph: {(error as Error).message}
          </div>
        )}
        {!isLoading && !error && data && (
          <div className="absolute inset-0">
            <GraphCanvas
              nodes={data.nodes}
              edges={data.edges}
              focalId={data.focal?.id}
              onSelectNode={setSelectedNode}
            />
          </div>
        )}
      </div>

      <Sheet
        open={!!selectedNode}
        onOpenChange={(open) => !open && setSelectedNode(null)}
      >
        <SheetContent className="space-y-4 sm:max-w-md">
          {selectedNode && (
            <>
              <SheetHeader>
                <SheetDescription className="font-mono text-[10px] uppercase tracking-tight">
                  {selectedNode.kind}
                </SheetDescription>
                <SheetTitle>{selectedNode.label}</SheetTitle>
              </SheetHeader>

              <div className="space-y-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => focusOn(selectedNode)}
                >
                  Focus on this node
                </Button>
                <DetailLink node={selectedNode} />
              </div>

              {selectedNode.attributes && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Attributes</CardTitle>
                    <CardDescription>From the canonical record</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1 text-xs">
                    {Object.entries(selectedNode.attributes).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3">
                        <span className="text-muted-foreground">{k}</span>
                        <span className="text-right font-mono break-all">
                          {v == null ? "—" : String(v)}
                        </span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function DetailLink({ node }: { node: GraphNode }) {
  const map: Partial<Record<NodeKind, string>> = {
    student: `/students/${node.id}`,
    person: `/people/${node.id}`,
    iep_version: `/ieps/${node.id}`,
  };
  const href = map[node.kind];
  if (!href) return null;
  return (
    <Button
      size="sm"
      variant="default"
      nativeButton={false}
      render={<a href={href} />}
    >
      Open {node.kind.replace(/_/g, " ")} page →
    </Button>
  );
}
