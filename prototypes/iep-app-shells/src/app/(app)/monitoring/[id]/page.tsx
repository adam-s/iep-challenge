// Per-student wired-probe view — the domain translation of the Dalfin
// "Connected Device" patient detail. Header has the student "pill" with
// case-number / setting / tier chips; the section title is "Wired
// probes" with search + Add probe; the Active / Data points / Log tabs
// mirror the original. Each card has a category-tinted glyph, vendor,
// probe ID, Manage + Connect toggle. The "+ Add probe" card and the
// floating success toast complete the composition.

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronRight,
  ClipboardEdit,
  MoreVertical,
  Plus,
  Search,
  Cable,
  Database,
  History,
  CircleCheck,
  AlertTriangle,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { MiniSparkline } from "@/components/charts/sparkline";
import {
  collectionLog,
  getMonitor,
  probeDataPoints,
  probeIcon,
  probeInk,
  probesForStudent,
  probeTint,
  type Probe,
} from "@/lib/sample-data";
import { formatRelativeDate } from "@/lib/format";

export default async function StudentMonitorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const m = getMonitor(id);
  if (!m) notFound();
  const probes = probesForStudent(id);
  const connected = probes.filter((p) => p.connected).length;
  return (
    <div>
      <PageHeader
        eyebrow="Caseload · Monitoring"
        title="Wired probes"
        description="The assessment instruments wired into this student's plan. A probe is a goal-bound source of data — CBM, behavior rating, articulation log, service minutes."
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <Breadcrumb name={m.shortName} />
        <StudentPill
          caseNumber={m.caseNumber}
          shortName={m.shortName}
          setting={m.setting}
          tier={m.serviceTier}
          fundingTag={m.fundingTag}
          daysOnPlan={m.daysOnPlan}
          caseload={m.caseload}
          status={m.status}
        />
        <SectionHeader connected={connected} total={probes.length} />
        <Tabs />
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {probes.map((p) => (
            <ProbeCard key={p.id} probe={p} />
          ))}
          <AddProbeCard />
        </div>
        <DataPointsTable probes={probes} />
        <CollectionLogList />
      </div>
      <ProbeSyncToast studentName={m.shortName} />
    </div>
  );
}

function Breadcrumb({ name }: { name: string }) {
  return (
    <nav
      className="mb-4 flex items-center gap-1.5 text-sm"
      style={{ color: "var(--shell-muted)" }}
    >
      <Link href="/monitoring" className="hover:underline">
        All caseload
      </Link>
      <ChevronRight size={13} strokeWidth={1.75} />
      <Link href="/monitoring" className="hover:underline">
        Monitoring
      </Link>
      <ChevronRight size={13} strokeWidth={1.75} />
      <span style={{ color: "var(--shell-ink)" }}>{name}</span>
    </nav>
  );
}

function StudentPill({
  caseNumber,
  shortName,
  setting,
  tier,
  fundingTag,
  daysOnPlan,
  caseload,
  status,
}: {
  caseNumber: string;
  shortName: string;
  setting: string;
  tier: string;
  fundingTag: string;
  daysOnPlan: number;
  caseload: string;
  status: string;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-2.5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <button
        className="flex items-center gap-2 rounded-md border px-3 py-1.5 hover:bg-[#f4f4f7]"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          {shortName
            .split(" ")
            .map((p) => p[0])
            .join("")}
        </span>
        <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          {shortName}
        </span>
        <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden>
          <path
            d="M1 1l4 4 4-4"
            fill="none"
            stroke="#6b7280"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <Chip label={caseNumber} mono />
      <Chip label={`Days on plan: ${daysOnPlan}`} />
      <Chip label={`Setting: ${setting}`} />
      <Chip label={`Tier ${tier}`} />
      <Chip label={fundingTag} />
      <Chip label={caseload} />
      <Chip label={status} tone="active" />
      <div className="ml-auto flex items-center gap-2">
        <button
          className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium"
          style={{
            borderColor: "var(--shell-accent)",
            color: "var(--shell-accent)",
            background: "#fff",
          }}
        >
          <Cable size={13} strokeWidth={1.75} />
          Integrated probes
        </button>
        <button
          className="rounded-md border p-1.5"
          style={{ borderColor: "var(--shell-hairline)" }}
          aria-label="More"
        >
          <MoreVertical
            size={14}
            strokeWidth={1.75}
            style={{ color: "var(--shell-muted)" }}
          />
        </button>
      </div>
    </div>
  );
}

function Chip({
  label,
  mono,
  tone,
}: {
  label: string;
  mono?: boolean;
  tone?: "active";
}) {
  const isActive = tone === "active";
  return (
    <span
      className={`text-xs ${mono ? "font-mono" : ""}`}
      style={{
        color: isActive ? "#1f6f44" : "var(--shell-muted)",
        padding: isActive ? "2px 8px" : "0",
        borderRadius: isActive ? 999 : 0,
        background: isActive ? "rgba(58, 142, 96, 0.12)" : "transparent",
      }}
    >
      {label}
    </span>
  );
}

function SectionHeader({
  connected,
  total,
}: {
  connected: number;
  total: number;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 20, color: "var(--shell-ink)" }}
        >
          Wired probes{" "}
          <span
            className="ml-1 font-mono text-sm"
            style={{ color: "var(--shell-muted)" }}
          >
            ({connected} / {total} streaming)
          </span>
        </h2>
        <p className="mt-0.5 text-sm" style={{ color: "var(--shell-muted)" }}>
          Manage what's feeding this student's plan. Each probe is bound to a goal.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <div
          className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
            minWidth: 240,
          }}
        >
          <Search size={13} strokeWidth={1.75} />
          <span>Search probe</span>
        </div>
        <button
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium"
          style={{ background: "var(--shell-accent)", color: "#fff" }}
        >
          <Plus size={13} strokeWidth={2} />
          Add probe
        </button>
      </div>
    </div>
  );
}

function Tabs() {
  return (
    <div
      className="mt-5 flex items-center gap-6 border-b"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Tab label="Active probes" icon={Cable} active />
      <Tab label="Data points" icon={Database} />
      <Tab label="Collection log" icon={History} />
    </div>
  );
}

function Tab({
  label,
  icon: Icon,
  active,
}: {
  label: string;
  icon: typeof Cable;
  active?: boolean;
}) {
  return (
    <button
      className="-mb-px flex items-center gap-1.5 border-b-2 px-1 pb-2 text-sm"
      style={{
        borderColor: active ? "var(--shell-accent)" : "transparent",
        color: active ? "var(--shell-accent)" : "var(--shell-muted)",
        fontWeight: active ? 500 : 400,
      }}
    >
      <Icon size={13} strokeWidth={1.75} />
      {label}
    </button>
  );
}

function ProbeCard({ probe }: { probe: Probe }) {
  const Icon = probeIcon(probe.category);
  return (
    <article
      className="rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex gap-3 p-4">
        <div
          className="flex h-20 w-24 shrink-0 items-end justify-end rounded-md p-2.5"
          style={{ background: probeTint(probe.category) }}
        >
          <Icon size={36} strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <h3
            className="truncate text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {probe.name}
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
            Vendor : {probe.vendor}
          </p>
          <p
            className="text-xs font-mono"
            style={{ color: "var(--shell-muted)" }}
          >
            ID: {probe.probeId}
          </p>
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span
              className="rounded-md border px-1.5 py-0.5 font-mono"
              style={{
                borderColor: "var(--shell-hairline)",
                color: probeInk(probe.category),
              }}
            >
              {probe.cadence}
            </span>
            <MiniSparkline
              data={probe.trend.length > 1 ? probe.trend : [0, 0]}
              width={64}
              height={18}
              color={probe.connected ? probeInk(probe.category) : "#cfd1d8"}
            />
            <span
              className="font-mono tabular-nums"
              style={{ color: probe.connected ? "var(--shell-ink)" : "var(--shell-muted)" }}
            >
              {probe.latestValue}
            </span>
          </div>
        </div>
      </div>
      <div
        className="flex items-center justify-between gap-2 border-t px-4 py-2"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <button
          className="inline-flex items-center gap-1.5 text-xs font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          <ClipboardEdit size={12} strokeWidth={1.75} />
          Manage
        </button>
        <ConnectToggle on={probe.connected} />
      </div>
      <div
        className="px-4 pb-3 text-[11px]"
        style={{ color: "var(--shell-muted)" }}
      >
        Bound to {probe.boundGoalLabel}
        {probe.note ? (
          <>
            {" · "}
            <span style={{ color: probe.tone === "warn" ? "#8a6a2a" : "var(--shell-muted)" }}>
              {probe.note}
            </span>
          </>
        ) : null}
      </div>
    </article>
  );
}

function ConnectToggle({ on }: { on: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="text-xs"
        style={{ color: on ? "var(--shell-ink)" : "var(--shell-muted)" }}
      >
        Connect
      </span>
      <span
        className="relative inline-flex h-4 w-7 items-center rounded-full transition-colors"
        style={{
          background: on ? "var(--shell-accent)" : "#dcdde4",
        }}
        aria-hidden
      >
        <span
          className="block h-3 w-3 rounded-full bg-white transition-transform"
          style={{ transform: on ? "translateX(14px)" : "translateX(2px)" }}
        />
      </span>
    </div>
  );
}

function AddProbeCard() {
  return (
    <button
      className="flex items-center gap-3 rounded-lg border border-dashed bg-white p-4 text-left transition-colors hover:bg-[#fafafd]"
      style={{ borderColor: "#cfd1d8" }}
    >
      <div
        className="flex h-20 w-24 items-center justify-center rounded-md"
        style={{ background: "#f4f4f7" }}
      >
        <Plus size={28} strokeWidth={1.5} style={{ color: "var(--shell-muted)" }} />
      </div>
      <div>
        <div
          className="text-sm font-medium"
          style={{ color: "var(--shell-ink)" }}
        >
          New probe
        </div>
        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          Wire a measurement source to a goal. CBM, DBR, articulation, service-minute log.
        </p>
        <span
          className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
          style={{ background: "var(--shell-accent)", color: "#fff" }}
        >
          <Plus size={11} strokeWidth={2} />
          Add probe
        </span>
      </div>
    </button>
  );
}

function DataPointsTable({ probes }: { probes: Probe[] }) {
  const byId = new Map(probes.map((p) => [p.id, p]));
  return (
    <section
      className="mt-8 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Data points
          </h3>
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Most recent readings across every wired probe.
          </p>
        </div>
        <button
          className="rounded-md border px-2.5 py-1 text-xs"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          Export CSV
        </button>
      </header>
      <table className="w-full text-sm">
        <thead>
          <tr
            className="text-left text-[11px] uppercase tracking-wider"
            style={{ color: "var(--shell-muted)" }}
          >
            <th className="px-5 py-2 font-medium">When</th>
            <th className="px-5 py-2 font-medium">Probe</th>
            <th className="px-5 py-2 font-medium">Value</th>
            <th className="px-5 py-2 font-medium">Context</th>
          </tr>
        </thead>
        <tbody>
          {probeDataPoints.map((dp) => {
            const probe = byId.get(dp.probeId);
            if (!probe) return null;
            return (
              <tr
                key={dp.id}
                className="text-sm"
                style={{ borderTop: "1px solid var(--shell-hairline)" }}
              >
                <td
                  className="px-5 py-2 font-mono text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {formatRelativeDate(dp.at)}
                </td>
                <td className="px-5 py-2" style={{ color: "var(--shell-ink)" }}>
                  {probe.name}
                </td>
                <td
                  className="px-5 py-2 font-mono tabular-nums"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {dp.value}
                </td>
                <td className="px-5 py-2 text-xs" style={{ color: "var(--shell-muted)" }}>
                  {dp.context ?? "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function CollectionLogList() {
  return (
    <section
      className="mt-8 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <h3 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Collection log
          </h3>
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Every probe action, who logged it, what changed.
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <CircleCheck size={12} strokeWidth={1.75} style={{ color: "#3a8e60" }} />
          Streaming
        </span>
      </header>
      <ol>
        {collectionLog.map((e) => (
          <li
            key={e.id}
            className="flex items-baseline gap-3 px-5 py-2.5"
            style={{ borderTop: "1px solid var(--shell-hairline)" }}
          >
            <span
              className="font-mono text-[10px] shrink-0"
              style={{ color: "var(--shell-muted)", width: 64 }}
            >
              {formatRelativeDate(e.at)}
            </span>
            <span className="text-xs leading-relaxed" style={{ color: "var(--shell-ink)" }}>
              <span className="font-medium">{e.actorInitials}</span>{" "}
              <span style={{ color: "var(--shell-muted)" }}>{e.verb}</span>{" "}
              <span>{e.probeName}</span>
              {e.detail ? (
                <span style={{ color: "var(--shell-muted)" }}> · {e.detail}</span>
              ) : null}
              {e.verb === "disconnected" ? (
                <AlertTriangle
                  size={11}
                  strokeWidth={2}
                  className="ml-1 inline align-baseline"
                  style={{ color: "#c4884a" }}
                />
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ProbeSyncToast({ studentName }: { studentName: string }) {
  return (
    <div className="pointer-events-none fixed bottom-8 right-8 hidden lg:block">
      <div
        className="pointer-events-auto flex items-center gap-3 rounded-lg border bg-white px-4 py-3 shadow-[0_14px_30px_-18px_rgba(15,15,20,0.18)]"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div className="relative flex h-9 w-9 items-center justify-center">
          <span
            className="absolute inset-0 rounded-full"
            style={{ background: "rgba(58, 142, 96, 0.08)" }}
          />
          <span
            className="absolute inset-1.5 rounded-full"
            style={{ background: "rgba(58, 142, 96, 0.14)" }}
          />
          <span
            className="relative flex h-5 w-5 items-center justify-center rounded-full"
            style={{ background: "#3a8e60", color: "#fff" }}
          >
            <svg viewBox="0 0 12 12" width="10" height="10">
              <path
                d="M2 6.4 L4.8 9 L10 3.2"
                fill="none"
                stroke="#fff"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>
        <div>
          <div className="text-sm font-medium" style={{ color: "#1f6f44" }}>
            Probe synced
          </div>
          <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {studentName} · today's data point is wired to the plan.
          </div>
        </div>
      </div>
    </div>
  );
}
