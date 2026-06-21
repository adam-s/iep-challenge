import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { auditorNav as nav } from "../../../lib/auditor-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Auditor's "who's been busy" view. Aggregates the last 30 days of
// audit rows by actor and surfaces the leaderboard with a per-actor
// verb-namespace breakdown so the auditor can spot unusual patterns
// (e.g., a single case manager generating 80% of pwn.* events on a
// week the rest of the team is on break).

interface ActorRow {
  actorId: string;
  actorName: string;
  total: number;
  byNamespace: Map<string, number>;
  lastAt: Date | null;
}

export default async function AuditActorsPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["auditor", "administrator"]);

  const services = await getServices();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const rows = await services.audit.list(services.db, { limit: 1000, since });

  const byActor = new Map<string, ActorRow>();
  for (const r of rows) {
    if (!r.actorPersonId) continue;
    const ns = r.action.split(".")[0];
    const existing =
      byActor.get(r.actorPersonId) ??
      ({
        actorId: r.actorPersonId,
        actorName: "Unknown actor",
        total: 0,
        byNamespace: new Map<string, number>(),
        lastAt: null,
      } satisfies ActorRow);
    existing.total += 1;
    existing.byNamespace.set(ns, (existing.byNamespace.get(ns) ?? 0) + 1);
    if (!existing.lastAt || r.occurredAt > existing.lastAt) {
      existing.lastAt = r.occurredAt;
    }
    byActor.set(r.actorPersonId, existing);
  }

  const actorIds = Array.from(byActor.keys());
  const users = actorIds.length
    ? await services.directory.listUsersById(services.db, actorIds)
    : [];
  const nameById = new Map(
    users.map((u) => [u.id, `${u.givenName} ${u.familyName}`.trim()]),
  );

  const leaderboard = Array.from(byActor.values())
    .map((r) => ({
      ...r,
      actorName: nameById.get(r.actorId) ?? r.actorName,
    }))
    .sort((a, b) => b.total - a.total);

  const allNamespaces = Array.from(
    new Set(leaderboard.flatMap((r) => Array.from(r.byNamespace.keys()))),
  ).sort();

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Auditor · Actors"
        title="Who emitted what, in the last 30 days."
        description={`${leaderboard.length} actor${leaderboard.length === 1 ? "" : "s"} responsible for ${rows.length} audit row${rows.length === 1 ? "" : "s"}.`}
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-6">
        {leaderboard.length === 0 ? (
          <EmptyRow label="No audit rows attributed to a known actor in the last 30 days." />
        ) : (
          <Table leaderboard={leaderboard} allNamespaces={allNamespaces} />
        )}
      </div>
    </AppShell>
  );
}

function Table({
  leaderboard,
  allNamespaces,
}: {
  leaderboard: ActorRow[];
  allNamespaces: string[];
}) {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <table className="w-full text-left text-sm">
        <thead
          className="text-[10px] uppercase tracking-[0.06em]"
          style={{ background: "#f7f7fa", color: "var(--shell-muted)" }}
        >
          <tr>
            <th className="px-4 py-2.5">Actor</th>
            <th className="px-4 py-2.5 text-right">Total</th>
            {allNamespaces.map((ns) => (
              <th key={ns} className="px-4 py-2.5 text-right">
                {ns}
              </th>
            ))}
            <th className="px-4 py-2.5">Last activity</th>
          </tr>
        </thead>
        <tbody>
          {leaderboard.map((r) => (
            <tr
              key={r.actorId}
              className="border-t"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <td className="px-4 py-3">
                <Link
                  href={`/audit/actor/${r.actorId}`}
                  className="text-sm font-medium hover:underline"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {r.actorName}
                </Link>
              </td>
              <td className="px-4 py-3 text-right">
                <span
                  className="font-mono tabular-nums"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {r.total}
                </span>
              </td>
              {allNamespaces.map((ns) => {
                const n = r.byNamespace.get(ns) ?? 0;
                return (
                  <td key={ns} className="px-4 py-3 text-right">
                    <span
                      className="font-mono tabular-nums"
                      style={{ color: n > 0 ? "var(--shell-ink)" : "var(--shell-muted)" }}
                    >
                      {n > 0 ? n : "·"}
                    </span>
                  </td>
                );
              })}
              <td className="px-4 py-3">
                <span
                  className="font-mono text-xs tabular-nums"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {r.lastAt
                    ? r.lastAt.toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : "—"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
