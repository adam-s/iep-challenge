import Link from "next/link";
import { AppShell } from "../../components/shell/app-shell";
import { PageHeader } from "../../components/shell/page-header";
import { CountsStrip } from "../../components/ui/counts-strip";
import { EmptyRow } from "../../components/ui/empty-row";
import { SectionHeader } from "../../components/ui/section-header";
import { auditorNav as nav } from "../../lib/auditor-nav";
import { getServices } from "../../lib/composition";
import { getCurrentPersona, requirePersonaKind } from "../../lib/persona";

export default async function AuditLanding() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["auditor", "administrator"]);

  const services = await getServices();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  // Auditor cares about state-changing events, not housekeeping. Persona
  // switches (`session.*`) outnumber substantive verbs ~100:1 in the
  // seed; without exclusion the 100-row cap is dominated by sessions
  // and the verb-family rollup shows only "session".
  const excludeActionPrefixes = ["session."];
  const [recent, since7d] = await Promise.all([
    services.audit.list(services.db, {
      limit: 100,
      since,
      excludeActionPrefixes,
    }),
    services.audit.list(services.db, {
      limit: 200,
      since: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      excludeActionPrefixes,
    }),
  ]);

  // Verb-prefix breakdown ("ard", "pwn", "discipline", "session", etc.)
  // — gives the auditor a quick orientation before drilling in.
  const verbCounts = new Map<string, number>();
  for (const r of recent) {
    const ns = r.action.split(".")[0];
    verbCounts.set(ns, (verbCounts.get(ns) ?? 0) + 1);
  }
  const topVerbs = Array.from(verbCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  // Actor display names for the recent feed.
  const actorIds = Array.from(
    new Set(
      recent.map((r) => r.actorPersonId).filter((id): id is string => Boolean(id)),
    ),
  );
  const actors = actorIds.length
    ? await services.directory.listUsersById(services.db, actorIds)
    : [];
  const actorById = new Map(
    actors.map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
  );

  const feed = recent.slice(0, 20);

  // Distinct actors with their action counts, descending. Each one
  // links to /audit/actor/<id> for deep-drill on a single person.
  const actorActionCounts = new Map<string, number>();
  for (const r of recent) {
    if (!r.actorPersonId) continue;
    actorActionCounts.set(
      r.actorPersonId,
      (actorActionCounts.get(r.actorPersonId) ?? 0) + 1,
    );
  }
  const actorRows = Array.from(actorActionCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({
      id,
      name: actorById.get(id) ?? "Unknown actor",
      count,
    }));

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Auditor"
        title={`Hi, ${firstName(persona.displayName)}.`}
        description="Every state change across every plan, ordered by time. Read-only — auditors never mutate."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <CountsStrip
          cells={[
            { label: "Entries · 30d", value: recent.length, sub: "Window cap is 100.", accent: true },
            { label: "Entries · 7d", value: since7d.length, sub: "Tighter recency view." },
            { label: "Distinct actors", value: actorIds.length, sub: "Unique acting persons." },
            { label: "Verb families", value: verbCounts.size, sub: "Namespaces represented." },
          ]}
        />
        <VerbBreakdown rows={topVerbs} />
        <PeopleWithActivity rows={actorRows} />
        <AuditFeed feed={feed} actorById={actorById} />
      </div>
    </AppShell>
  );
}

function PeopleWithActivity({
  rows,
}: {
  rows: { id: string; name: string; count: number }[];
}) {
  if (rows.length === 0) return null;
  return (
    <section className="mt-9">
      <SectionHeader
        title="People with activity"
        subtitle="Click a name for that person's full trail"
      />
      <ul
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {rows.map((r, i) => (
          <li
            key={r.id}
            style={{
              borderTop:
                i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <Link
              href={`/audit/actor/${r.id}`}
              className="flex items-baseline gap-4 px-4 py-3 transition-colors hover:bg-[#fafaff]"
            >
              <span
                className="flex-1 text-sm"
                style={{ color: "var(--shell-ink)" }}
              >
                {r.name}
              </span>
              <span
                className="font-mono text-xs tabular-nums"
                style={{ color: "var(--shell-muted)" }}
              >
                {r.count} {r.count === 1 ? "action" : "actions"}
              </span>
              <span
                className="text-xs"
                style={{ color: "var(--shell-accent)" }}
              >
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function VerbBreakdown({ rows }: { rows: [string, number][] }) {
  if (rows.length === 0) return null;
  const max = rows[0][1];
  return (
    <section className="mt-9">
      <SectionHeader
        title="Verb families · last 30 days"
        subtitle="Where the activity lives"
      />
      <div
        className="rounded-lg border bg-white p-4"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <ul className="flex flex-col gap-2">
          {rows.map(([ns, count]) => (
            <li key={ns} className="flex items-center gap-3">
              <span
                className="w-24 shrink-0 text-xs uppercase tracking-[0.06em]"
                style={{ color: "var(--shell-muted)" }}
              >
                {ns}
              </span>
              <div
                className="flex-1 overflow-hidden rounded-sm"
                style={{
                  background: "#f0f0f3",
                  height: 8,
                }}
              >
                <div
                  style={{
                    background: "var(--shell-accent)",
                    height: "100%",
                    width: `${(count / max) * 100}%`,
                  }}
                />
              </div>
              <span
                className="w-10 shrink-0 text-right font-mono text-xs tabular-nums"
                style={{ color: "var(--shell-ink)" }}
              >
                {count}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function AuditFeed({
  feed,
  actorById,
}: {
  feed: {
    id: string;
    occurredAt: Date;
    action: string;
    actorPersonId: string | null;
    resourceKind: string;
    resourceId: string;
  }[];
  actorById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Recent events"
        subtitle={`Most recent ${feed.length} entries`}
      />
      {feed.length === 0 ? (
        <EmptyRow label="No audit entries in the last 30 days." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {feed.map((a, i) => (
            <li
              key={a.id}
              style={{
                borderTop:
                  i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <Link
                href={`/audit/resource/${a.resourceKind}/${a.resourceId}`}
                className="flex items-baseline gap-4 px-4 py-3 transition-colors hover:bg-[#fafaff]"
              >
                <span
                  className="font-mono text-[11px] tabular-nums shrink-0"
                  style={{ color: "var(--shell-muted)", width: 110 }}
                >
                  {formatTimestamp(a.occurredAt)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm" style={{ color: "var(--shell-ink)" }}>
                    {prettyAction(a.action)}
                  </div>
                  <div
                    className="mt-0.5 text-xs"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {a.actorPersonId
                      ? (actorById.get(a.actorPersonId) ?? "Unknown actor")
                      : "system"}{" "}
                    · {a.resourceKind}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


function prettyAction(action: string): string {
  const [ns, ...rest] = action.split(".");
  const verb = rest.join(".").replaceAll("_", " ");
  const prefix =
    ns.toUpperCase() === ns
      ? ns.toUpperCase()
      : ns[0]?.toUpperCase() + ns.slice(1);
  return `${prefix}: ${verb}`;
}

function formatTimestamp(at: Date): string {
  const ago = Date.now() - at.getTime();
  const mins = Math.floor(ago / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function firstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] ?? displayName;
}
