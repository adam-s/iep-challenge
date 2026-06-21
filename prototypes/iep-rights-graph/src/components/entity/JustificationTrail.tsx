import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { EdgePredicate, GraphEdge } from "@/types/graph";

const PREDICATE_TONE: Partial<Record<EdgePredicate, string>> = {
  RESPONSIBLE_FOR: "border-amber-300 bg-amber-50 text-amber-900",
  CONTAINS: "border-violet-300 bg-violet-50 text-violet-900",
  MUST_BE_INFORMED_OF: "border-rose-300 bg-rose-50 text-rose-900",
  CASE_MANAGES: "border-sky-300 bg-sky-50 text-sky-900",
  PROVIDES_SERVICE_TO: "border-teal-300 bg-teal-50 text-teal-900",
};

/**
 * Render the chain of stored edges that justified a recipient's inclusion.
 * Each edge is a chip; arrows separate them.
 */
export function JustificationTrail({ edges }: { edges: GraphEdge[] }) {
  if (edges.length === 0) {
    return (
      <p className="text-xs italic text-muted-foreground">No edges recorded.</p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {edges.map((e, i) => (
        <span key={e.id} className="inline-flex items-center gap-1.5">
          <Badge
            variant="outline"
            className={
              PREDICATE_TONE[e.predicate] ?? "border-muted-foreground/30"
            }
          >
            <span className="font-mono text-[10px] tracking-tight">
              {e.predicate}
            </span>
          </Badge>
          <span className="text-[10px] text-muted-foreground">
            {e.subjectKind} → {e.objectKind}
          </span>
          {i < edges.length - 1 && (
            <ArrowRight className="size-3 text-muted-foreground" />
          )}
        </span>
      ))}
    </div>
  );
}
