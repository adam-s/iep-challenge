// Goal-vital heatmap — students × goal-domains. The building-wide read in
// one glance: who's drifting on what. The same monitoring data the
// caseload page uses, transposed and tinted. Each cell's saturation
// encodes how far from aim the trend sits; tone color encodes direction.

import Link from "next/link";
import { ArrowLeft, Filter, GraduationCap, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { monitors, type VitalTone } from "@/lib/sample-data";

// Canonical column set — the goal domains we'll always show, in this
// order. Real students don't have every domain; missing cells render
// muted with a dash.
const DOMAINS = [
  { key: "reading", label: "Reading", aliases: ["WCPM", "Braille"] },
  { key: "comp", label: "Comp.", aliases: ["Comp."] },
  { key: "math", label: "Math", aliases: ["Math"] },
  { key: "speech", label: "Speech", aliases: ["Articul.", "Echo."] },
  { key: "behavior", label: "Behavior", aliases: ["Behavior", "On-task", "Tokens"] },
  { key: "social", label: "Social", aliases: ["Joint att.", "Manding"] },
  { key: "service", label: "Service", aliases: ["Service"] },
  { key: "attendance", label: "Attend.", aliases: ["Att."] },
  { key: "wellness", label: "Wellness", aliases: ["Anxiety"] },
];

export default function HeatmapPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Caseload · Heatmap"
        title="Where the caseload sits, right now."
        description="Every student down the left, every goal domain across the top. Read the columns to find weak spots in the program; read the rows to find a student to call."
      />
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-8 md:py-6">
        <nav
          className="mb-4 flex items-center gap-1.5 text-sm"
          style={{ color: "var(--shell-muted)" }}
        >
          <Link href="/monitoring" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft size={11} strokeWidth={1.75} />
            Monitoring
          </Link>
          <span>·</span>
          <span style={{ color: "var(--shell-ink)" }}>Heatmap</span>
        </nav>

        <FilterBar />
        <Heatmap />
        <Legend />
      </div>
    </div>
  );
}

function FilterBar() {
  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Pill
        icon={<GraduationCap size={13} strokeWidth={1.75} />}
        label="Building"
        value="Lincoln Elementary"
      />
      <Pill label="Grade band" value="K–5" />
      <Pill label="Plan type" value="All" />
      <Pill label="Sort" value="Most off-track" />
      <div className="ml-auto flex items-center gap-2">
        <div
          className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
            minWidth: 220,
          }}
        >
          <Search size={13} strokeWidth={1.75} />
          <span>Search student, domain…</span>
        </div>
        <button
          className="flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <Filter size={13} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
          View
        </button>
      </div>
    </div>
  );
}

function Pill({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <button
      className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
    >
      {icon ? <span style={{ color: "var(--shell-muted)" }}>{icon}</span> : null}
      <span style={{ color: "var(--shell-muted)" }}>{label}</span>
      <span>{value}</span>
    </button>
  );
}

// Pick the best vital for each domain by alias match.
function cellFor(student: typeof monitors[number], domain: typeof DOMAINS[number]) {
  for (const alias of domain.aliases) {
    const v = student.vitals.find((x) => x.label.toLowerCase().startsWith(alias.toLowerCase()));
    if (v) return v;
  }
  return null;
}

function Heatmap() {
  return (
    <section
      className="mt-4 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-separate" style={{ borderSpacing: 0 }}>
          <thead>
            <tr>
              <th
                className="sticky left-0 z-10 bg-white px-4 py-2 text-left text-[11px] font-medium uppercase tracking-wider"
                style={{
                  color: "var(--shell-muted)",
                  borderBottom: "1px solid var(--shell-hairline)",
                  borderRight: "1px solid var(--shell-hairline)",
                  minWidth: 220,
                }}
              >
                Student
              </th>
              {DOMAINS.map((d) => (
                <th
                  key={d.key}
                  className="px-2 py-2 text-center text-[11px] font-medium uppercase tracking-wider"
                  style={{
                    color: "var(--shell-muted)",
                    borderBottom: "1px solid var(--shell-hairline)",
                    minWidth: 76,
                  }}
                >
                  {d.label}
                </th>
              ))}
              <th
                className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider"
                style={{
                  color: "var(--shell-muted)",
                  borderBottom: "1px solid var(--shell-hairline)",
                }}
              >
                Off-aim
              </th>
            </tr>
          </thead>
          <tbody>
            {monitors.map((s) => {
              const offAim = s.vitals.filter(
                (v) => v.tone === "warn" || v.tone === "abnormal",
              ).length;
              return (
                <tr key={s.studentId}>
                  <td
                    className="sticky left-0 z-10 bg-white px-4 py-2"
                    style={{
                      borderBottom: "1px solid var(--shell-hairline)",
                      borderRight: "1px solid var(--shell-hairline)",
                    }}
                  >
                    <Link
                      href={`/monitoring/${s.studentId}`}
                      className="block hover:underline"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      <div className="text-sm font-medium">{s.shortName}</div>
                      <div
                        className="font-mono text-[10px]"
                        style={{ color: "var(--shell-muted)" }}
                      >
                        {s.caseNumber} · {s.grade.split("·")[0]?.trim()}
                      </div>
                    </Link>
                  </td>
                  {DOMAINS.map((d) => {
                    const v = cellFor(s, d);
                    return (
                      <td
                        key={d.key}
                        className="px-1.5 py-1"
                        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
                      >
                        <HeatCell vital={v} />
                      </td>
                    );
                  })}
                  <td
                    className="px-3 py-2 text-right"
                    style={{ borderBottom: "1px solid var(--shell-hairline)" }}
                  >
                    <span
                      className="font-mono text-sm tabular-nums"
                      style={{
                        color:
                          offAim === 0
                            ? "var(--shell-muted)"
                            : offAim === 1
                              ? "#c4884a"
                              : "#c4564a",
                      }}
                    >
                      {offAim}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function HeatCell({ vital }: { vital: { value: string; unit?: string; tone: VitalTone } | null }) {
  if (!vital) {
    return (
      <div
        className="flex h-12 items-center justify-center rounded-md"
        style={{
          background: "#fafafc",
          color: "var(--shell-muted)",
          border: "1px solid #f4f4f7",
        }}
      >
        <span className="text-[11px]">—</span>
      </div>
    );
  }
  const { bg, fg } = tintFor(vital.tone);
  return (
    <div
      className="flex h-12 flex-col items-center justify-center rounded-md"
      style={{ background: bg, color: fg, border: `1px solid ${borderFor(vital.tone)}` }}
      title={`${vital.value}${vital.unit ?? ""}`}
    >
      <span className="font-mono text-[13px] font-medium tabular-nums">
        {vital.value}
      </span>
      {vital.unit ? (
        <span className="text-[9px]" style={{ opacity: 0.7 }}>
          {vital.unit}
        </span>
      ) : null}
    </div>
  );
}

function tintFor(tone: VitalTone) {
  switch (tone) {
    case "good":
      return { bg: "#eef6f1", fg: "#1f6f44" };
    case "warn":
      return { bg: "#fbf4ec", fg: "#8a6a2a" };
    case "abnormal":
      return { bg: "#fbeeea", fg: "#8a342a" };
    case "muted":
    default:
      return { bg: "#fafafc", fg: "#6b7280" };
  }
}

function borderFor(tone: VitalTone) {
  switch (tone) {
    case "good":
      return "#dfeee6";
    case "warn":
      return "#f1e4cf";
    case "abnormal":
      return "#f1d8d2";
    case "muted":
    default:
      return "#f0f0f4";
  }
}

function Legend() {
  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-4 rounded-lg border bg-white px-4 py-3 text-xs"
      style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
    >
      <span>Legend:</span>
      <LegendSwatch tone="good" label="On or above aim" />
      <LegendSwatch tone="warn" label="Drifting" />
      <LegendSwatch tone="abnormal" label="Off-aim · review" />
      <LegendSwatch tone="muted" label="No data / not applicable" />
      <span className="ml-auto">
        Click a row to open the student. Click a column header to sort by that domain.
      </span>
    </div>
  );
}

function LegendSwatch({ tone, label }: { tone: VitalTone; label: string }) {
  const { bg } = tintFor(tone);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className="inline-block h-3 w-5 rounded-sm"
        style={{ background: bg, border: `1px solid ${borderFor(tone)}` }}
      />
      {label}
    </span>
  );
}
