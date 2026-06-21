/**
 * ComplianceStrip (P7c) — the "what needs doing" rollup above the caseload:
 * every PENDING compliance clock across the viewer's matters, due-soonest
 * first, straight from deadlines-as-data (the table IS the answer — nothing is
 * recomputed client-side). Overdue reads in words AND tone; quiet when clear.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CalendarClock } from "lucide-react";
import { StatusPill, Text } from "@keystone/ui";
import { useApi, useIdentity, useRouteRef } from "@keystone/frontend-plugin-api";
import { caseloadApiRef } from "./api.js";
import { studentDetailRoute } from "./routes.js";

const SHOW = 5;

export function ComplianceStrip() {
  const client = useApi(caseloadApiRef);
  const me = useIdentity();
  const detailPath = useRouteRef(studentDetailRoute);
  const deadlines = useQuery({
    queryKey: ["caseload", "compliance", me.id],
    queryFn: () => client.complianceDeadlines.query(),
  });
  const rows = deadlines.data ?? [];
  if (deadlines.isPending || deadlines.isError || rows.length === 0) return null;

  return (
    <section aria-label="Compliance deadlines" className="mb-4 rounded-md border bg-muted/20 px-4 py-3">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
        <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
        Due across your caseload
      </p>
      <ul className="grid gap-1.5">
        {rows.slice(0, SHOW).map((d) => (
          <li key={`${d.matterId}:${d.clockId}`} className="flex items-baseline gap-3 text-sm">
            <StatusPill tone={d.overdue ? "danger" : "info"}>{d.overdue ? "Overdue" : `Due ${d.dueAt.slice(0, 10)}`}</StatusPill>
            <Link to={detailPath({ matterId: d.matterId, tab: "timeline" })} className="font-medium text-foreground hover:underline">
              {d.studentName}
            </Link>
            <span className="text-muted-foreground">{d.title}</span>
          </li>
        ))}
      </ul>
      {rows.length > SHOW ? <Text tone="muted">…and {rows.length - SHOW} more</Text> : null}
    </section>
  );
}
