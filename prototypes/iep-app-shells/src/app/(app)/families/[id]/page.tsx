import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Check,
  Languages,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";
import { getFamily, students, audit } from "@/lib/sample-data";
import { formatRelativeDate } from "@/lib/format";

export default async function FamilyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const family = getFamily(id);
  if (!family) notFound();
  const linkedStudents = students.filter((s) => family.studentIds.includes(s.id));

  return (
    <div>
      <header
        className="px-8 pt-10 pb-6"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div className="mx-auto max-w-4xl">
          <Link href="/dashboards/overview" className="text-xs" style={{ color: "var(--shell-muted)" }}>
            ← Caseload
          </Link>
          <h1
            className="mt-3 font-semibold tracking-tight"
            style={{ fontSize: 28, color: "var(--shell-ink)" }}
          >
            {family.displayName}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--shell-muted)" }}>
            {linkedStudents.map((s) => s.shortName).join(", ")} ·{" "}
            {family.contacts.length} contact{family.contacts.length === 1 ? "" : "s"}
          </p>
        </div>
      </header>
      <section
        className="mx-auto mt-5 max-w-4xl rounded-md border px-4 py-2.5 md:px-5"
        style={{ borderColor: "var(--shell-hairline)", background: "#fafaff" }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs" style={{ color: "var(--shell-ink)" }}>
            <ShieldCheck
              size={11}
              strokeWidth={1.75}
              className="-mt-0.5 mr-1 inline"
              style={{ color: "var(--shell-accent)" }}
            />
            You can see this family because you're the case manager for{" "}
            {linkedStudents.map((s) => s.shortName).join(" and ")}.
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
      <div className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-10 space-y-10">
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Edges to students
            </h2>
            <span
              className="text-[10px] uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Each row is an edge on the graph
            </span>
          </div>
          <ul className="space-y-1.5">
            {family.contacts.flatMap((c) =>
              linkedStudents.map((s) => (
                <li
                  key={`${c.id}-${s.id}`}
                  className="flex items-baseline gap-2 rounded-md px-3 py-2 text-xs"
                  style={{ background: "#fafafc" }}
                >
                  <span
                    className="w-28 shrink-0 font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {c.shortName}
                  </span>
                  <span style={{ color: "var(--shell-muted)" }}>
                    is legal party for
                  </span>
                  <span style={{ color: "var(--shell-ink)" }}>
                    {s.shortName}
                  </span>
                  <span
                    className="ml-auto font-mono text-[10px]"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {c.relationship}
                  </span>
                </li>
              )),
            )}
          </ul>
        </section>
        <section>
          <h2
            className="mb-3 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Contacts
          </h2>
          <ul className="space-y-3">
            {family.contacts.map((c) => (
              <li
                key={c.id}
                className="rounded-lg border bg-white p-5"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-base font-medium" style={{ color: "var(--shell-ink)" }}>
                      {c.shortName}
                    </div>
                    <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
                      {c.relationship}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs" style={{ color: "var(--shell-muted)" }}>
                    <span className="inline-flex items-center gap-1">
                      {c.preferredContact === "Email" ? (
                        <Mail size={12} strokeWidth={1.75} />
                      ) : c.preferredContact === "Phone" ? (
                        <Phone size={12} strokeWidth={1.75} />
                      ) : (
                        <MessageCircle size={12} strokeWidth={1.75} />
                      )}
                      {c.preferredContact}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Languages size={12} strokeWidth={1.75} />
                      {c.language}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
                    style={{
                      background: c.consentOnFile ? "rgba(58, 142, 96, 0.12)" : "rgba(196, 86, 74, 0.12)",
                      color: c.consentOnFile ? "#1f6f44" : "#a4423a",
                    }}
                  >
                    {c.consentOnFile ? (
                      <Check size={11} strokeWidth={2.5} />
                    ) : (
                      <X size={11} strokeWidth={2.5} />
                    )}
                    {c.consentOnFile ? "Consent on file" : "Consent outstanding"}
                  </span>
                  {c.notes ? (
                    <span className="text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                      {c.notes}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2
            className="mb-3 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Communication log
          </h2>
          <ol className="space-y-2">
            {audit.slice(0, 4).map((e) => (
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
  );
}
