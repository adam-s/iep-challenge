import { ArrowLeft, BookOpen } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { adminNav } from "../../../lib/admin-nav";
import { caseManagerNav } from "../../../lib/case-manager-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";
import {
  findRegulation,
  type EnforcementStatus,
} from "../../../lib/regulations";

interface RouteParams {
  params: Promise<{ obl: string }>;
}

export default async function RegulationDetail({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, [
    "administrator",
    "case_manager",
    "specialist",
    "auditor",
  ]);
  const nav = persona.kind === "administrator" ? adminNav : caseManagerNav;

  const { obl } = await params;
  const reg = findRegulation(obl);
  if (!reg) notFound();

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow={`${persona.kind} · Regulation · ${reg.code}`}
        title={reg.title}
        description={reg.citation}
        actions={
          <Link
            href="/regulations"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to index
          </Link>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <Status status={reg.status} />

        <Section title="Citation">
          <p className="font-mono text-sm" style={{ color: "var(--shell-ink)" }}>
            {reg.citation}
          </p>
          <p className="mt-2 text-xs" style={{ color: "var(--shell-muted)" }}>
            Verbatim §-text lives in{" "}
            <span style={{ color: "var(--shell-accent)" }}>
              docs/case-management-research/obligations.md#{reg.anchor}
            </span>
            . When the per-OBL verbatim corpus parser lands, this card
            renders the exact regulation text below the §-cite.
          </p>
        </Section>

        <Section title="How the app enforces it">
          <p className="text-sm" style={{ color: "var(--shell-ink)" }}>
            {reg.mechanism || "Not yet documented."}
          </p>
        </Section>

        <Section title="Code paths">
          <p
            className="font-mono text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            {reg.codePaths || "—"}
          </p>
        </Section>

        <Section title="Where this lives in the app">
          <p
            className="font-mono text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            {reg.surface || "—"}
          </p>
        </Section>

        <p
          className="mt-8 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          Source of truth:{" "}
          <span style={{ color: "var(--shell-accent)" }}>
            docs/case-management-research/enforcement-map.md
          </span>
          . Edit there; this page re-renders.
        </p>
      </div>
    </AppShell>
  );
}

function Status({ status }: { status: EnforcementStatus }) {
  const { bg, color, label, blurb } = (() => {
    switch (status) {
      case "enforced":
        return {
          bg: "#eaf7f0",
          color: "#1f6b3a",
          label: "✅ Enforced",
          blurb:
            "A code-level gate, validator, state-machine guard, deadline, or UI surface actively prevents this obligation from being violated.",
        };
      case "partial":
        return {
          bg: "#fbf3e0",
          color: "#7a5a17",
          label: "⚠ Partial",
          blurb:
            "Substrate exists (schema, audit trail, query) but the user-facing affordance or the full validator is incomplete.",
        };
      case "missing":
        return {
          bg: "#fbe7e7",
          color: "#a13434",
          label: "❌ Missing",
          blurb:
            "The obligation is documented but no code currently enforces it. The app cannot prevent a violation today.",
        };
      case "deferred":
        return {
          bg: "#f0f0f3",
          color: "var(--shell-muted)" as string,
          label: "〰 Deferred",
          blurb:
            "Out of scope for the current release. Tracked in the enforcement-map for future work.",
        };
    }
  })();
  return (
    <section
      className="mb-6 rounded-lg border p-4"
      style={{
        borderColor: color,
        background: bg,
      }}
    >
      <div className="text-xs font-semibold uppercase tracking-[0.06em]" style={{ color }}>
        {label}
      </div>
      <p className="mt-1.5 text-sm" style={{ color }}>
        {blurb}
      </p>
    </section>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <h2
        className="text-[10px] font-semibold uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-accent)" }}
      >
        {title}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
