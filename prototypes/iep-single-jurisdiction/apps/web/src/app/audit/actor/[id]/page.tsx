import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { CountsStrip } from "../../../../components/ui/counts-strip";
import { EmptyRow } from "../../../../components/ui/empty-row";
import { SectionHeader } from "../../../../components/ui/section-header";
import { auditorNav as nav } from "../../../../lib/auditor-nav";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export default async function ActorHistoryPage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["auditor", "administrator"]);

  const { id: actorId } = await params;
  const services = await getServices();

  const users = await services.directory.listUsersById(services.db, [actorId]);
  const actor = users[0];
  if (!actor) notFound();

  // Recent 200 actions, filtered to this actor.
  const all = await services.audit.list(services.db, {
    actorPersonId: actorId,
    limit: 200,
  });

  // Bucket by namespace.
  const counts = new Map<string, number>();
  for (const a of all) {
    const ns = a.action.split(".")[0];
    counts.set(ns, (counts.get(ns) ?? 0) + 1);
  }
  const topVerbs = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  // Touched resources (by kind).
  const kindCounts = new Map<string, number>();
  for (const a of all) {
    kindCounts.set(a.resourceKind, (kindCounts.get(a.resourceKind) ?? 0) + 1);
  }
  const distinctResources = new Set(all.map((a) => a.resourceId)).size;
  const firstAt = all.length ? all[all.length - 1].occurredAt : null;
  const lastAt = all.length ? all[0].occurredAt : null;

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Auditor · Actor"
        title={`${actor.givenName} ${actor.familyName}`}
        description={`${actor.email} · Everything ${actor.givenName} has done across every plan, newest first.`}
        actions={
          <Link
            href="/audit"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to log
          </Link>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <CountsStrip
          cells={[
            { label: "Total entries", value: all.length, sub: "Capped at 200.", accent: true },
            { label: "Verb families", value: counts.size, sub: "Namespaces represented." },
            { label: "Resources touched", value: distinctResources, sub: "Distinct ids." },
            {
              label: "First → last",
              value: firstAt && lastAt
                ? `${shortDate(firstAt)} → ${shortDate(lastAt)}`
                : "—",
              sub: "Span of recorded activity.",
            },
          ]}
        />
        <VerbBreakdown rows={topVerbs} />
        <Feed rows={all.slice(0, 25)} />
      </div>
    </AppShell>
  );
}

function VerbBreakdown({ rows }: { rows: [string, number][] }) {
  if (rows.length === 0) return null;
  const max = rows[0][1];
  return (
    <section className="mt-9">
      <SectionHeader
        title="Verb families"
        subtitle="What this person mostly does"
      />
      <div
        className="rounded-lg border bg-white p-4"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <ul className="flex flex-col gap-2">
          {rows.map(([ns, count]) => (
            <li key={ns} className="flex items-center gap-3">
              <span
                className="w-28 shrink-0 text-xs uppercase tracking-[0.06em]"
                style={{ color: "var(--shell-muted)" }}
              >
                {ns}
              </span>
              <div
                className="flex-1 overflow-hidden rounded-sm"
                style={{ background: "#f0f0f3", height: 8 }}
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

function Feed({
  rows,
}: {
  rows: {
    id: string;
    occurredAt: Date;
    action: string;
    resourceKind: string;
    resourceId: string;
  }[];
}) {
  return (
    <section className="mt-9">
      <SectionHeader title="Recent entries" subtitle={`Top ${rows.length}`} />
      {rows.length === 0 ? (
        <EmptyRow label="No audit entries recorded for this actor." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {rows.map((a, i) => (
            <li
              key={a.id}
              style={{
                borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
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
                    {a.resourceKind}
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
  return verb ? `${prefix}: ${verb}` : prefix;
}

function shortDate(at: Date): string {
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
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
