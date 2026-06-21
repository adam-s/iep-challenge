import { BookOpen, ScrollText } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../components/shell/app-shell";
import { PageHeader } from "../../components/shell/page-header";
import { EmptyRow } from "../../components/ui/empty-row";
import { adminNav } from "../../lib/admin-nav";
import { caseManagerNav } from "../../lib/case-manager-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../lib/persona";
import {
  loadRegulations,
  type EnforcementStatus,
  type Regulation,
} from "../../lib/regulations";

// District-internal browse of every obligation row in the enforcement
// map. Staff-only for v1 — family-facing law lookup is a separate
// surface (different tone, different access). Reads directly from
// docs/case-management-research/enforcement-map.md at request time,
// no DB, no API.

interface RouteSearch {
  searchParams?: Promise<{ q?: string; status?: string }>;
}

export default async function RegulationsIndex({ searchParams }: RouteSearch) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, [
    "administrator",
    "case_manager",
    "specialist",
    "auditor",
  ]);
  const nav = persona.kind === "administrator" ? adminNav : caseManagerNav;

  const search = searchParams ? await searchParams : undefined;
  const q = (search?.q ?? "").trim().toLowerCase();
  const statusFilter = search?.status as EnforcementStatus | undefined;

  const all = loadRegulations();
  const filtered = all.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (!q) return true;
    return (
      r.code.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.citation.toLowerCase().includes(q) ||
      r.mechanism.toLowerCase().includes(q)
    );
  });

  const counts: Record<EnforcementStatus, number> = {
    enforced: 0,
    partial: 0,
    missing: 0,
    deferred: 0,
  };
  for (const r of all) counts[r.status] += 1;

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow={`${persona.kind} · Regulations`}
        title="Every obligation the app enforces, in one place."
        description="Search by OBL code, §-cite, or concept. Each row links to the canonical text and the surfaces that touch it."
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <CountsRow counts={counts} totalShown={filtered.length} totalAll={all.length} />
        <SearchBar q={q} status={statusFilter} />
        <RegulationsList rows={filtered} q={q} />
      </div>
    </AppShell>
  );
}

function CountsRow({
  counts,
  totalShown,
  totalAll,
}: {
  counts: Record<EnforcementStatus, number>;
  totalShown: number;
  totalAll: number;
}) {
  return (
    <section
      className="mb-6 grid grid-cols-2 overflow-hidden rounded-lg border bg-white sm:grid-cols-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Cell label="Total" value={totalAll} accent />
      <Cell label="Enforced" value={counts.enforced} tone="good" />
      <Cell label="Partial" value={counts.partial} tone="warn" />
      <Cell label="Missing" value={counts.missing} tone="bad" />
      <Cell
        label="Showing"
        value={totalShown}
        tone={totalShown === totalAll ? "muted" : "neutral"}
      />
    </section>
  );
}

function Cell({
  label,
  value,
  accent,
  tone,
}: {
  label: string;
  value: number;
  accent?: boolean;
  tone?: "good" | "warn" | "bad" | "muted" | "neutral";
}) {
  const color = (() => {
    if (tone === "good") return "#1f6b3a";
    if (tone === "warn") return "#7a5a17";
    if (tone === "bad") return "#a13434";
    if (tone === "muted") return "var(--shell-muted)";
    return "var(--shell-ink)";
  })();
  return (
    <div
      className="border-r px-5 py-4 last:border-r-0"
      style={{
        borderColor: "var(--shell-hairline)",
        background: accent ? "#fafaff" : "#ffffff",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </div>
      <div
        className="mt-1 font-mono text-2xl font-semibold tabular-nums"
        style={{ color }}
      >
        {value}
      </div>
    </div>
  );
}

function SearchBar({ q, status }: { q: string; status?: EnforcementStatus }) {
  return (
    <form
      action="/regulations"
      method="get"
      className="mb-5 flex flex-wrap items-center gap-2"
    >
      <input
        type="text"
        name="q"
        defaultValue={q}
        placeholder="Search OBL-014, §300.503, 'consent', 'recess'…"
        className="flex-1 min-w-[240px] rounded-md border bg-white px-3 py-2 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      />
      <select
        name="status"
        defaultValue={status ?? ""}
        className="rounded-md border bg-white px-3 py-2 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      >
        <option value="">All statuses</option>
        <option value="enforced">Enforced ✅</option>
        <option value="partial">Partial ⚠</option>
        <option value="missing">Missing ❌</option>
        <option value="deferred">Deferred 〰</option>
      </select>
      <button
        type="submit"
        className="rounded-md px-4 py-2 text-sm font-medium text-white"
        style={{ background: "var(--shell-ink)" }}
      >
        Filter
      </button>
    </form>
  );
}

function RegulationsList({ rows, q }: { rows: Regulation[]; q: string }) {
  if (rows.length === 0) {
    return (
      <EmptyRow
        label={
          q ? `No obligations match "${q}".` : "No obligations on file."
        }
      />
    );
  }
  return (
    <ul
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      {rows.map((r, i) => (
        <li
          key={r.code}
          style={{
            borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
          }}
        >
          <Link
            href={`/regulations/${r.code}`}
            className="flex items-baseline gap-4 px-4 py-3 transition-colors hover:bg-[#fafaff]"
          >
            <span
              className="w-20 shrink-0 font-mono text-xs"
              style={{ color: "var(--shell-accent)" }}
            >
              {r.code}
            </span>
            <div className="min-w-0 flex-1">
              <div
                className="text-sm font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {r.title}
              </div>
              <div
                className="mt-0.5 font-mono text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {r.citation}
              </div>
            </div>
            <StatusBadge status={r.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function StatusBadge({ status }: { status: EnforcementStatus }) {
  const palette = (() => {
    switch (status) {
      case "enforced":
        return { bg: "#eaf7f0", color: "#1f6b3a", label: "✅ enforced" };
      case "partial":
        return { bg: "#fbf3e0", color: "#7a5a17", label: "⚠ partial" };
      case "missing":
        return { bg: "#fbe7e7", color: "#a13434", label: "❌ missing" };
      case "deferred":
        return { bg: "#f0f0f3", color: "var(--shell-muted)" as string, label: "〰 deferred" };
    }
  })();
  return (
    <span
      className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]"
      style={{ background: palette.bg, color: palette.color }}
    >
      {palette.label}
    </span>
  );
}
