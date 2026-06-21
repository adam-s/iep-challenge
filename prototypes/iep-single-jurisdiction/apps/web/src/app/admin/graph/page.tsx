import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { EmptyRow } from "../../../components/ui/empty-row";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Rights-graph trace inspector. Admin/auditor lens onto the
// `graph_edges` table that drives `services.rights.canPerform` and
// `services.rights.deriveVisibility`. Pick a focus (a student or a
// person) from the dropdown; render every edge that flows TO or FROM
// that node. Used when somebody asks "why can't this teacher see this
// IEP?" or "who's on this student's team?".
//
// Read-only debug surface. No mutations, no audit emission.

interface RouteSearch {
  searchParams?: Promise<{ focus?: string }>;
}

interface EdgeRow {
  edgeId: string;
  predicate: string;
  subjectKind: string;
  subjectId: string;
  subjectLabel: string;
  objectKind: string;
  objectId: string;
  objectLabel: string;
  startAt: Date | null;
  endAt: Date | null;
  derived: boolean;
  metadata: Record<string, unknown> | null;
}

export default async function AdminGraphPage({ searchParams }: RouteSearch) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator", "auditor"]);

  const services = await getServices();
  const focusParam = (await searchParams)?.focus?.trim() ?? "";

  const choices = await services.atlas.focusNodeChoices(services.db, {
    limit: 50,
  });

  // Parse `focus=<kind>:<id>` (kind ∈ {student, user}). Empty means
  // "no focus yet" — render the picker only.
  const focus = parseFocusParam(focusParam, choices);
  const edges = focus
    ? ((await services.atlas.edgesForFocus(services.db, {
        kind: focus.kind === "user" ? "user" : "student",
        id: focus.id,
      })) as EdgeRow[])
    : [];

  const outbound = edges.filter(
    (e) =>
      focus !== null &&
      e.subjectKind === (focus.kind === "user" ? "person" : "student") &&
      e.subjectId === focus.id,
  );
  const inbound = edges.filter(
    (e) =>
      focus !== null &&
      e.objectKind === (focus.kind === "user" ? "person" : "student") &&
      e.objectId === focus.id,
  );

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow={`${persona.kind === "auditor" ? "Auditor" : "Administrator"} · Rights graph`}
        title="Every edge that flows to or from a node."
        description="Debug surface for the rights graph that powers visibility derivations. Pick a focus to see its fanout — predicates, temporal windows, and whether the edge is derived from a role grant or written directly."
      />
      <div
        className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <FocusPicker choices={choices} current={focus} />
        {focus === null ? (
          <EmptyState />
        ) : (
          <div className="mt-8 space-y-8">
            <FocusSummary focus={focus} outboundCount={outbound.length} inboundCount={inbound.length} />
            <EdgeSection
              title="Outbound"
              subtitle={`${focus.label} is the SUBJECT of these edges.`}
              edges={outbound}
            />
            <EdgeSection
              title="Inbound"
              subtitle={`${focus.label} is the OBJECT of these edges.`}
              edges={inbound}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}

interface Focus {
  kind: "student" | "user";
  id: string;
  label: string;
}

function parseFocusParam(
  raw: string,
  choices: { kind: "student" | "user"; id: string; label: string }[],
): Focus | null {
  if (!raw) return null;
  // Format: `<kind>:<id>`. We validate against the picker's candidate
  // list so a stale URL can't trigger a query for an unknown id.
  const [kindRaw, ...rest] = raw.split(":");
  const id = rest.join(":");
  if (!id || (kindRaw !== "student" && kindRaw !== "user")) return null;
  const match = choices.find((c) => c.kind === kindRaw && c.id === id);
  if (!match) return null;
  return { kind: match.kind, id: match.id, label: match.label };
}

function FocusPicker({
  choices,
  current,
}: {
  choices: { kind: "student" | "user"; id: string; label: string }[];
  current: Focus | null;
}) {
  const students = choices.filter((c) => c.kind === "student");
  const users = choices.filter((c) => c.kind === "user");
  const currentValue = current ? `${current.kind}:${current.id}` : "";
  return (
    <form
      action="/admin/graph"
      method="get"
      className="flex flex-wrap items-center gap-2"
    >
      <select
        name="focus"
        defaultValue={currentValue}
        className="min-w-[280px] flex-1 rounded-md border bg-white px-3 py-2 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      >
        <option value="">Pick a focus…</option>
        {students.length > 0 ? (
          <optgroup label="Students">
            {students.map((s) => (
              <option key={`student:${s.id}`} value={`student:${s.id}`}>
                {s.label}
              </option>
            ))}
          </optgroup>
        ) : null}
        {users.length > 0 ? (
          <optgroup label="People">
            {users.map((u) => (
              <option key={`user:${u.id}`} value={`user:${u.id}`}>
                {u.label}
              </option>
            ))}
          </optgroup>
        ) : null}
      </select>
      <button
        type="submit"
        className="rounded-md px-4 py-2 text-sm font-medium text-white"
        style={{ background: "var(--shell-ink)" }}
      >
        Trace
      </button>
      {current ? (
        <Link
          href="/admin/graph"
          className="rounded-md border bg-white px-3 py-2 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          Clear
        </Link>
      ) : null}
    </form>
  );
}

function EmptyState() {
  return (
    <section
      className="mt-8 rounded-lg border bg-white p-6"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <p
        className="text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Pick a focus above to see every edge that flows to or from it. Use this
        when you&rsquo;re debugging &ldquo;why can&rsquo;t this teacher see
        this IEP?&rdquo; or &ldquo;who&rsquo;s on this student&rsquo;s team?&rdquo;
      </p>
    </section>
  );
}

function FocusSummary({
  focus,
  outboundCount,
  inboundCount,
}: {
  focus: Focus;
  outboundCount: number;
  inboundCount: number;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Focus
      </div>
      <h2
        className="mt-1 text-lg font-semibold tracking-tight"
        style={{ color: "var(--shell-ink)" }}
      >
        {focus.label}
      </h2>
      <p
        className="mt-1 font-mono text-[11px]"
        style={{ color: "var(--shell-muted)" }}
      >
        {focus.kind}:{focus.id}
      </p>
      <p
        className="mt-3 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        {outboundCount} outbound · {inboundCount} inbound
      </p>
    </section>
  );
}

function EdgeSection({
  title,
  subtitle,
  edges,
}: {
  title: string;
  subtitle: string;
  edges: EdgeRow[];
}) {
  const grouped = groupByPredicate(edges);
  return (
    <section>
      <header className="mb-3">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 18, color: "var(--shell-ink)" }}
        >
          {title}
        </h2>
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          {subtitle}
        </p>
      </header>
      {edges.length === 0 ? (
        <EmptyRow label="No edges." />
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <PredicateGroup key={group.predicate} group={group} kind={title} />
          ))}
        </div>
      )}
    </section>
  );
}

function PredicateGroup({
  group,
  kind,
}: {
  group: { predicate: string; edges: EdgeRow[] };
  kind: string;
}) {
  return (
    <div>
      <div
        className="mb-2 inline-flex items-center gap-2 rounded-md px-2 py-0.5 font-mono text-[11px]"
        style={{
          background: "#eef0fb",
          color: "var(--shell-accent)",
        }}
      >
        {group.predicate}
        <span style={{ color: "var(--shell-muted)" }}>· {group.edges.length}</span>
      </div>
      <ul
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {group.edges.map((edge, i) => (
          <li
            key={edge.edgeId}
            className="px-4 py-3"
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <EdgeRowView edge={edge} kind={kind} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function EdgeRowView({ edge, kind }: { edge: EdgeRow; kind: string }) {
  // For outbound edges, the "other side" is the object; for inbound,
  // the "other side" is the subject. The display is centered on the
  // counterparty so the reader doesn't have to re-read the focus name
  // in every row.
  const counterparty = kind === "Outbound"
    ? { kind: edge.objectKind, id: edge.objectId, label: edge.objectLabel }
    : { kind: edge.subjectKind, id: edge.subjectId, label: edge.subjectLabel };

  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <div className="min-w-0 flex-1">
        <div
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          {counterparty.label}
        </div>
        <div
          className="mt-0.5 font-mono text-[11px]"
          style={{ color: "var(--shell-muted)" }}
        >
          {counterparty.kind}:{counterparty.id.slice(0, 8)}
        </div>
      </div>
      <WindowBadge startAt={edge.startAt} endAt={edge.endAt} />
      {edge.derived ? <DerivedBadge /> : null}
    </div>
  );
}

function WindowBadge({
  startAt,
  endAt,
}: {
  startAt: Date | null;
  endAt: Date | null;
}) {
  const label = formatWindow(startAt, endAt);
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]"
      style={{
        background: label === "always" ? "#eaf7f0" : "#f0f0f3",
        color: label === "always" ? "#1f6b3a" : "var(--shell-muted)",
      }}
    >
      {label}
    </span>
  );
}

function DerivedBadge() {
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]"
      style={{
        background: "#fbf3e0",
        color: "#7a5a17",
      }}
      title="Derived from a role assignment, not a direct edge insertion."
    >
      Derived
    </span>
  );
}

function formatWindow(startAt: Date | null, endAt: Date | null): string {
  if (!startAt && !endAt) return "always";
  const start = startAt ? startAt.toISOString().slice(0, 10) : "—";
  const end = endAt ? endAt.toISOString().slice(0, 10) : "open";
  return `${start} → ${end}`;
}

function groupByPredicate(
  edges: EdgeRow[],
): { predicate: string; edges: EdgeRow[] }[] {
  const buckets = new Map<string, EdgeRow[]>();
  for (const edge of edges) {
    const bucket = buckets.get(edge.predicate);
    if (bucket) bucket.push(edge);
    else buckets.set(edge.predicate, [edge]);
  }
  return Array.from(buckets.entries())
    .map(([predicate, list]) => ({ predicate, edges: list }))
    .sort((a, b) => a.predicate.localeCompare(b.predicate));
}
