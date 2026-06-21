// Caseload balancer — staff down the page, each with their load shown
// as a bar against the cap. Students under each staff card are
// draggable in spirit (no drag handler — the interaction is shown via
// affordance: grip handles, "Move…" buttons). The bar turns amber when
// over cap. A reassignment hint at the top tells you who's over and
// where you might shift load.

import {
  ArrowRight,
  Building2,
  Filter,
  GripVertical,
  Move,
  Plus,
  Search,
  UserCog,
  UsersRound,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { caseloads, type StaffCaseload } from "@/lib/sample-data";

export default function CaseloadsPage() {
  const overCap = caseloads.filter((s) => s.minutesPerWeek > s.cap);
  const headroom = caseloads.find((s) => s.cap - s.minutesPerWeek > 400);
  return (
    <div>
      <PageHeader
        eyebrow="District · Caseloads"
        title="Balance the load before the year does it for you."
        description="Each staff member's weekly minutes against the cap. Drag a student to another caseload to rebalance — the math updates live."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Plus size={13} strokeWidth={2} />
            Add a staff member
          </button>
        }
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-6">
        <ReassignmentBanner overCap={overCap[0]} headroom={headroom} />
        <FilterBar />
        <div className="mt-5 space-y-4">
          {caseloads.map((s) => (
            <StaffCard key={s.staffId} staff={s} />
          ))}
        </div>
        <UnplacedStrip />
      </div>
    </div>
  );
}

function ReassignmentBanner({
  overCap,
  headroom,
}: {
  overCap?: StaffCaseload;
  headroom?: StaffCaseload;
}) {
  if (!overCap || !headroom) return null;
  return (
    <section
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
      style={{
        borderColor: "rgba(196,86,74,0.32)",
        background: "#fdf6f4",
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
          style={{ background: "#fbeeea", color: "#8a342a" }}
        >
          <UserCog size={14} strokeWidth={1.75} />
        </span>
        <div className="text-sm leading-relaxed">
          <span style={{ color: "var(--shell-ink)" }}>
            <span className="font-medium">{overCap.staffName}</span> is{" "}
            <span style={{ color: "#8a342a" }}>
              {overCap.minutesPerWeek - overCap.cap} min/wk over cap.
            </span>
          </span>{" "}
          <span style={{ color: "var(--shell-muted)" }}>
            {headroom.staffName} has{" "}
            <span className="font-mono" style={{ color: "var(--shell-ink)" }}>
              {headroom.cap - headroom.minutesPerWeek}
            </span>{" "}
            min headroom. Consider moving one of the tier-I students.
          </span>
        </div>
      </div>
      <button
        className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-sm font-medium"
        style={{ color: "#8a342a", border: "1px solid #f1d8d2" }}
      >
        See suggested moves
        <ArrowRight size={12} strokeWidth={2} />
      </button>
    </section>
  );
}

function FilterBar() {
  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Pill icon={<Building2 size={13} strokeWidth={1.75} />} label="Building" value="Lincoln" />
      <Pill icon={<UsersRound size={13} strokeWidth={1.75} />} label="Role" value="All" />
      <Pill label="Sort by" value="Closest to cap" />
      <div className="ml-auto flex items-center gap-2">
        <div
          className="flex items-center gap-2 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)", minWidth: 220 }}
        >
          <Search size={13} strokeWidth={1.75} />
          <span>Search staff, student…</span>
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

function StaffCard({ staff }: { staff: StaffCaseload }) {
  const pct = Math.min(120, Math.round((staff.minutesPerWeek / staff.cap) * 100));
  const over = staff.minutesPerWeek > staff.cap;
  const barColor = over
    ? "#c4564a"
    : pct >= 90
      ? "#c4884a"
      : "var(--shell-accent)";
  return (
    <article
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            {staff.initials}
          </span>
          <div>
            <div className="text-[15px] font-medium" style={{ color: "var(--shell-ink)" }}>
              {staff.staffName}
            </div>
            <div className="text-xs" style={{ color: "var(--shell-muted)" }}>
              {staff.role} · {staff.building}
            </div>
          </div>
        </div>
        <div className="min-w-[240px] flex-1 md:max-w-xs">
          <div className="flex items-baseline justify-between text-xs">
            <span style={{ color: "var(--shell-muted)" }}>Weekly load</span>
            <span
              className="font-mono tabular-nums"
              style={{ color: over ? "#8a342a" : "var(--shell-ink)" }}
            >
              {staff.minutesPerWeek} / {staff.cap} min
            </span>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full"
            style={{ background: "#f4f4f7" }}
          >
            <div
              className="h-full"
              style={{
                width: `${Math.min(100, pct)}%`,
                background: barColor,
              }}
            />
          </div>
          <div
            className="mt-1 text-[11px]"
            style={{ color: over ? "#8a342a" : "var(--shell-muted)" }}
          >
            {over
              ? `${pct}% — over cap by ${staff.minutesPerWeek - staff.cap} min`
              : `${pct}% of cap`}
          </div>
        </div>
      </header>
      <ul className="divide-y" style={{ borderColor: "var(--shell-hairline)" }}>
        {staff.students.map((s) => (
          <li key={s.studentId} className="flex items-center gap-3 px-5 py-3 md:px-6">
            <GripVertical
              size={14}
              strokeWidth={1.5}
              style={{ color: "var(--shell-muted)", cursor: "grab" }}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                  {s.shortName}
                </span>
                <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
                  Grade {s.grade}
                </span>
                <span
                  className="rounded-md border px-1.5 py-0.5 font-mono text-[10px]"
                  style={{
                    borderColor: "var(--shell-hairline)",
                    color: "var(--shell-muted)",
                  }}
                >
                  Tier {s.needTier}
                </span>
              </div>
              {s.note ? (
                <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
                  {s.note}
                </div>
              ) : null}
            </div>
            <span
              className="font-mono text-sm tabular-nums shrink-0"
              style={{ color: "var(--shell-ink)" }}
            >
              {s.minutesPerWeek} min
            </span>
            <button
              className="inline-flex shrink-0 items-center gap-1 rounded-md border bg-white px-2 py-1 text-xs"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-muted)",
              }}
            >
              <Move size={11} strokeWidth={1.75} />
              Move
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}

function UnplacedStrip() {
  return (
    <section
      className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-5 py-4"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div>
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
          Two students aren't on a caseload yet
        </div>
        <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
          Recent referrals waiting for an assignment. Both are tier-II reading.
        </p>
      </div>
      <button
        className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
        style={{ background: "var(--shell-accent)" }}
      >
        Open the queue
        <ArrowRight size={12} strokeWidth={2} />
      </button>
    </section>
  );
}
