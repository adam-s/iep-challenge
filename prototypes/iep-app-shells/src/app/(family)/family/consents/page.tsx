// Consent inbox — pending up top, signed below, each item plain-language
// with an optional "what does the law say" disclosure. The threshold
// motif: signing is a gate that earns its ceremony, so the "Read &
// sign" button gets the indigo accent and the row gets a calm tint.

import Link from "next/link";
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Pen,
} from "lucide-react";
import { familyConsents, type FamilyConsent } from "@/lib/sample-data";

export default function FamilyConsentsPage() {
  const pending = familyConsents.filter((c) => !c.signed);
  const signed = familyConsents.filter((c) => c.signed);
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-10">
      <Crumbs />
      <Header pending={pending.length} />

      <section className="mt-6 space-y-4">
        {pending.map((c) => (
          <PendingCard key={c.id} consent={c} />
        ))}
      </section>

      <section className="mt-10">
        <h2
          className="text-sm font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Already signed
        </h2>
        <ul
          className="mt-3 overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {signed.map((c, i) => (
            <li
              key={c.id}
              className="px-5 py-3"
              style={{
                borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
              }}
            >
              <SignedRow consent={c} />
            </li>
          ))}
        </ul>
      </section>

      <Trust />
    </div>
  );
}

function Crumbs() {
  return (
    <nav
      className="mb-3 flex items-center gap-1.5 text-sm"
      style={{ color: "var(--shell-muted)" }}
    >
      <Link
        href="/family"
        className="inline-flex items-center gap-1 hover:underline"
      >
        <ArrowLeft size={11} strokeWidth={1.75} />
        Home
      </Link>
      <span>·</span>
      <span style={{ color: "var(--shell-ink)" }}>Permissions</span>
    </nav>
  );
}

function Header({ pending }: { pending: number }) {
  return (
    <header>
      <h1
        className="font-semibold tracking-tight"
        style={{ fontSize: 28, color: "var(--shell-ink)", letterSpacing: -0.5 }}
      >
        {pending === 0
          ? "Nothing's waiting on you."
          : pending === 1
            ? "One thing to read."
            : `${pending} things to read.`}
      </h1>
      <p
        className="mt-2 max-w-2xl text-[15px] leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Permissions stay short and in plain language. You can say no to any of these — nothing about Alex's plan will change.
      </p>
    </header>
  );
}

function PendingCard({ consent }: { consent: FamilyConsent }) {
  return (
    <article
      className="rounded-lg border bg-white p-5 md:p-6"
      style={{
        borderColor: "rgba(94,106,210,0.32)",
        background: "#fafaff",
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
          style={{ background: "#eef0fb", color: "var(--shell-accent)" }}
        >
          <Pen size={14} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3
              className="text-[18px] font-semibold tracking-tight"
              style={{ color: "var(--shell-ink)" }}
            >
              {consent.title}
            </h3>
            {consent.deadline ? (
              <span
                className="inline-flex items-center gap-1 text-xs"
                style={{ color: "#8a342a" }}
              >
                <AlarmClock size={11} strokeWidth={1.75} />
                {consent.deadline}
              </span>
            ) : null}
          </div>
          <p
            className="mt-1 text-[15px] leading-relaxed"
            style={{ color: "var(--shell-ink)" }}
          >
            {consent.oneLine}
          </p>
          <p
            className="mt-3 max-w-prose text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            {consent.body}
          </p>
          {consent.citation ? (
            <DisclosureRow citation={consent.citation} />
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              Read & sign
              <ArrowRight size={12} strokeWidth={2} />
            </button>
            <button
              className="rounded-md border bg-white px-3 py-2 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              Not now
            </button>
            <button
              className="rounded-md px-3 py-2 text-sm"
              style={{ color: "var(--shell-muted)" }}
            >
              I have a question
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function DisclosureRow({
  citation,
}: {
  citation: NonNullable<FamilyConsent["citation"]>;
}) {
  return (
    <details
      className="group mt-3 rounded-md border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <summary
        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs"
        style={{ color: "var(--shell-muted)" }}
      >
        <ChevronRight
          size={11}
          strokeWidth={1.75}
          className="transition-transform group-open:rotate-90"
        />
        What does the law actually say?
      </summary>
      <div
        className="border-t px-3 py-2"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
          {citation.title}
        </div>
        <p
          className="mt-1 text-xs leading-relaxed"
          style={{
            color: "var(--shell-ink)",
            fontFamily: "var(--font-geist-mono)",
          }}
        >
          {citation.body}
        </p>
      </div>
    </details>
  );
}

function SignedRow({ consent }: { consent: FamilyConsent }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div>
        <div className="flex items-baseline gap-2">
          <CheckCircle2
            size={13}
            strokeWidth={1.75}
            style={{ color: "#1f6f44", transform: "translateY(2px)" }}
          />
          <span className="text-[15px]" style={{ color: "var(--shell-ink)" }}>
            {consent.title}
          </span>
        </div>
        <div className="ml-5 text-xs" style={{ color: "var(--shell-muted)" }}>
          {consent.oneLine}
        </div>
      </div>
      <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
        Signed by {consent.signedBy} ·{" "}
        {consent.signedAt
          ? new Date(consent.signedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : ""}
      </span>
    </div>
  );
}

function Trust() {
  return (
    <p
      className="mt-10 max-w-2xl text-sm leading-relaxed"
      style={{ color: "var(--shell-muted)" }}
    >
      Whatever you sign, you can change later. If a permission was signed by
      mistake, the case manager can walk you through how to take it back.
    </p>
  );
}
