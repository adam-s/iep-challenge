import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  FileText,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { getStudent, families, audit, staff } from "@/lib/sample-data";
import { formatDate, formatRelativeDate } from "@/lib/format";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const student = getStudent(id);
  if (!student) notFound();

  const family = families.find((f) => f.studentIds.includes(student.id));
  const caseManager = staff.find((s) => s.id === student.caseManagerId);
  const studentAudit = audit.filter((a) => a.object.toLowerCase().includes(student.shortName.split(" ")[0].toLowerCase()));

  return (
    <div>
      {/* Hero header */}
      <header className="px-8 pt-10 pb-6" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
        <div className="mx-auto max-w-5xl">
          <Link
            href="/dashboards/overview"
            className="text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            ← Caseload
          </Link>
          <div className="mt-3 flex items-start gap-5">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-xl text-lg font-medium"
              style={{ background: "#e7e7ec", color: "var(--shell-ink)" }}
            >
              {student.shortName
                .split(" ")
                .map((p) => p[0])
                .join("")}
            </div>
            <div className="min-w-0 flex-1">
              <h1
                className="font-semibold tracking-tight"
                style={{ fontSize: 28, color: "var(--shell-ink)" }}
              >
                {student.shortName}
              </h1>
              <div
                className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
                style={{ color: "var(--shell-muted)" }}
              >
                <span>Grade {student.grade}</span>
                <span aria-hidden>·</span>
                <span>{student.school}</span>
                <span aria-hidden>·</span>
                <span style={{ color: "var(--shell-ink)" }}>{student.planType}</span>
              </div>
            </div>
            <div className="hidden text-right md:block">
              <div
                className="text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ color: "var(--shell-muted)" }}
              >
                Next milestone
              </div>
              <div className="mt-1 text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                {student.nextDeadline.label}
              </div>
              <div className="font-mono text-xs" style={{ color: "var(--shell-accent)" }}>
                {formatDate(student.nextDeadline.date)}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* JustificationTrail — paradigm.md "Why can I see this?" affordance */}
      <section
        className="mx-auto mt-5 max-w-5xl rounded-md border px-4 py-2.5 md:px-5"
        style={{
          borderColor: "var(--shell-hairline)",
          background: "#fafaff",
        }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs" style={{ color: "var(--shell-ink)" }}>
            <ShieldCheck
              size={11}
              strokeWidth={1.75}
              className="-mt-0.5 mr-1 inline"
              style={{ color: "var(--shell-accent)" }}
            />
            You can see this plan because you're{" "}
            <span style={{ fontWeight: 500 }}>{student.shortName}</span>'s
            case manager.
          </p>
          <button
            className="inline-flex items-center gap-0.5 text-[11px]"
            style={{ color: "var(--shell-accent)" }}
          >
            Edit permissions
            <ArrowRight size={11} strokeWidth={1.75} />
          </button>
        </div>
      </section>

      {/* Body — sidebar metadata + tabs */}
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[220px_1fr]">
          <aside>
            <MetaBlock
              title="Plan status"
              icon={FileText}
              rows={[
                { k: "Type", v: student.planType },
                { k: "Status", v: student.planStatus },
                { k: "Services / wk", v: `${student.servicesPerWeekMinutes} min` },
              ]}
            />
            <MetaBlock
              title="Team"
              icon={Users}
              rows={[
                { k: "Case manager", v: caseManager?.name ?? "—" },
                { k: "School", v: student.school },
              ]}
            />
            <MetaBlock
              title="Family"
              icon={Stethoscope}
              rows={
                family
                  ? family.contacts.map((c) => ({
                      k: c.relationship,
                      v: `${c.shortName} · ${c.language}`,
                    }))
                  : [{ k: "No contacts", v: "—" }]
              }
            />
          </aside>
          <div>
            <Tabs current="Plan" />
            <section className="mt-6">
              <h2 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                Plan summary
              </h2>
              <p className="mt-2 max-w-prose text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                {student.shortName} works with a small group three times a week. The latest
                progress note shows steady growth in {student.primaryNeed.toLowerCase()}.
                The team is preparing for the next milestone — {student.nextDeadline.label.toLowerCase()}.
              </p>
              <div
                className="mt-6 rounded-md border p-4"
                style={{ borderColor: "var(--shell-hairline)", background: "#fafaff" }}
              >
                <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "var(--shell-accent)" }}>
                  <FileText size={11} strokeWidth={1.75} />
                  Goal · reading fluency
                </div>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--shell-ink)" }}>
                  By {formatDate(student.nextDeadline.date)}, {student.shortName} will read
                  grade-level passages at 95 words per minute with 95% accuracy.
                </p>
                <div className="mt-3 flex items-center gap-3 text-xs" style={{ color: "var(--shell-muted)" }}>
                  <span>Progress</span>
                  <div className="h-1 w-32 rounded-full" style={{ background: "#e7e7ec" }}>
                    <div className="h-full rounded-full" style={{ width: "68%", background: "var(--shell-accent)" }} />
                  </div>
                  <span className="font-mono">68%</span>
                </div>
              </div>
            </section>
            <section className="mt-10">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                  Team
                </h2>
                <span
                  className="text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  Each row is an edge on the graph
                </span>
              </div>
              <ul className="mt-3 space-y-1.5">
                {[
                  {
                    name: caseManager?.name ?? "Sarah K.",
                    verb: "is case manager of",
                    since: "Aug 22, 2025",
                  },
                  {
                    name: "Marcus T.",
                    verb: "provides reading instruction to",
                    since: "Sep 4, 2025",
                  },
                  {
                    name: "Dr. Park",
                    verb: "evaluated",
                    since: "Apr 6, 2025",
                  },
                  {
                    name: family?.contacts[0]?.shortName ?? "L. Rivera",
                    verb: "is legal party for",
                    since: "—",
                  },
                  {
                    name: "B. Choi",
                    verb: "administers the campus that serves",
                    since: "—",
                  },
                ].map((row, i) => (
                  <li
                    key={i}
                    className="flex items-baseline gap-2 rounded-md px-3 py-2 text-xs"
                    style={{ background: "#fafafc" }}
                  >
                    <span
                      className="w-24 shrink-0 font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      {row.name}
                    </span>
                    <span style={{ color: "var(--shell-muted)" }}>
                      {row.verb}
                    </span>
                    <span style={{ color: "var(--shell-ink)" }}>
                      {student.shortName}
                    </span>
                    <span
                      className="ml-auto font-mono text-[10px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {row.since}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="mt-10">
              <h2 className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                Activity
              </h2>
              <ol className="mt-3 space-y-2">
                {(studentAudit.length > 0 ? studentAudit : audit.slice(0, 4)).map((e) => (
                  <li
                    key={e.id}
                    className="flex items-baseline gap-3 rounded-md px-3 py-2 text-xs"
                    style={{ background: "#fafafc" }}
                  >
                    <span className="font-mono text-[10px] w-16 shrink-0" style={{ color: "var(--shell-muted)" }}>
                      {formatRelativeDate(e.at)}
                    </span>
                    <span style={{ color: "var(--shell-ink)" }}>
                      <span className="font-medium">{e.actorInitials}</span>{" "}
                      <span style={{ color: "var(--shell-muted)" }}>{e.verb}</span>{" "}
                      {e.object}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetaBlock({
  title,
  icon: Icon,
  rows,
}: {
  title: string;
  icon: typeof FileText;
  rows: { k: string; v: string }[];
}) {
  return (
    <div className="mb-6">
      <div
        className="mb-2 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        <Icon size={11} strokeWidth={1.75} />
        {title}
      </div>
      <dl className="space-y-1.5">
        {rows.map((r, i) => (
          <div key={i} className="flex justify-between gap-3 text-xs">
            <dt style={{ color: "var(--shell-muted)" }}>{r.k}</dt>
            <dd className="text-right" style={{ color: "var(--shell-ink)" }}>{r.v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Tabs({ current }: { current: string }) {
  const tabs = ["Plan", "Team", "Evaluations", "Services", "History"];
  return (
    <nav className="flex gap-6 border-b" style={{ borderColor: "var(--shell-hairline)" }}>
      {tabs.map((t) => {
        const active = t === current;
        return (
          <button
            key={t}
            className="-mb-px pb-2 text-sm"
            style={{
              borderBottom: active ? "2px solid var(--shell-accent)" : "2px solid transparent",
              color: active ? "var(--shell-ink)" : "var(--shell-muted)",
              fontWeight: active ? 500 : 400,
            }}
          >
            {t}
          </button>
        );
      })}
    </nav>
  );
}
