import { ArrowLeft, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FamilyShell } from "../../../../components/shell/family-shell";
import { getServices } from "../../../../lib/composition";
import { parentNav } from "../../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { AckButton } from "./ack-button";

const nav = parentNav;

interface RouteParams {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ ok?: string; error?: string }>;
}

export default async function NoticePage({
  params,
  searchParams,
}: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const { id: noticeId } = await params;
  const search = searchParams ? await searchParams : undefined;
  const services = await getServices();

  const notice = await services.notices.get(services.db, noticeId);
  if (!notice) notFound();
  if (notice.recipientPersonId !== persona.personId) {
    // Not addressed to this guardian — refuse to expose details.
    notFound();
  }

  const acknowledged = !!notice.acknowledgedAt;

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <Link
          href="/parent"
          className="inline-flex items-center gap-1.5 text-xs"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeft size={12} strokeWidth={1.75} />
          Back home
        </Link>
        <header className="mt-4 mb-7">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-muted)" }}
          >
            A message about the plan
          </div>
          <h1
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 26 }}
          >
            {plainNoticeTitle(notice.responsibilityRef)}
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--shell-muted)" }}>
            Sent {notice.deliveredAt ? formatLong(notice.deliveredAt) : "recently"}.
            {notice.effectiveAt
              ? ` Starts ${formatLong(notice.effectiveAt)}.`
              : ""}
          </p>
        </header>

        <article
          className="rounded-lg border bg-white p-5 leading-relaxed"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <p style={{ color: "var(--shell-ink)" }}>
            The school is letting you know about a change or update in your
            child&rsquo;s plan. The details, who&rsquo;s responsible, and any
            attachments are on file with the case manager and available to you
            on request.
          </p>
          <p className="mt-3 text-sm" style={{ color: "var(--shell-muted)" }}>
            Acknowledging this message tells the school that you saw it. It does
            not mean you agree with everything — you can still reach out to the
            team with questions or concerns at any time.
          </p>
        </article>

        {search?.ok ? (
          <CalmBanner tone="success">
            <CheckCircle2 size={14} strokeWidth={2} />
            Thanks — we recorded that you saw this message.
          </CalmBanner>
        ) : null}
        {search?.error ? (
          <CalmBanner tone="warn">
            Couldn&rsquo;t save: {search.error}
          </CalmBanner>
        ) : null}

        {acknowledged ? (
          <p
            className="mt-6 inline-flex items-center gap-2 rounded-md px-3 py-1 text-xs font-medium"
            style={{ background: "#eaf7f0", color: "#1f6b3a" }}
          >
            <CheckCircle2 size={12} strokeWidth={2} />
            Acknowledged {notice.acknowledgedAt ? formatLong(notice.acknowledgedAt) : ""}
          </p>
        ) : (
          <AckButton noticeId={noticeId} />
        )}
      </div>
    </FamilyShell>
  );
}

function CalmBanner({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "success" | "warn";
}) {
  const bg = tone === "success" ? "#eaf7f0" : "#fbf3e0";
  const color = tone === "success" ? "#1f6b3a" : "#7a5a17";
  return (
    <div
      className="mt-5 inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium"
      style={{ background: bg, color }}
    >
      {children}
    </div>
  );
}

function plainNoticeTitle(responsibilityRef: string): string {
  if (responsibilityRef.toLowerCase().includes("guardian")) {
    return "An update from your child's team";
  }
  return "An update about the plan";
}

function formatLong(at: Date): string {
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
