import { actAttrs, DisclosureCard } from "@iep/ui";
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
import { acknowledgePwnAction } from "./actions";

const nav = parentNav;

interface RouteParams {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ ok?: string; error?: string }>;
}

export default async function PwnPage({ params, searchParams }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const { id: pwnId } = await params;
  const search = searchParams ? await searchParams : undefined;
  const services = await getServices();

  const pwn = await services.pwns.get(services.db, pwnId);
  if (!pwn) notFound();

  // Visibility gate: this guardian must guardian-of the student on this PWN.
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  if (!scope.studentIds.has(pwn.studentId)) {
    notFound();
  }

  const student = await services.students.getStudent(
    services.db,
    pwn.studentId,
  );

  const acknowledged = !!pwn.acknowledgedAt;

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
            A decision letter about{" "}
            {student ? `${student.givenName}'s plan` : "the plan"}
          </div>
          <h1
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 26 }}
          >
            {plainTitle(pwn.triggerEvent, pwn.triggerScope)}
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--shell-muted)" }}>
            {pwn.deliveredAt
              ? `Sent ${formatLong(pwn.deliveredAt)}.`
              : "Not yet delivered."}
            {pwn.proposedEffectiveDate
              ? ` Proposed start: ${formatProposed(pwn.proposedEffectiveDate)}.`
              : ""}
          </p>
        </header>

        <div className="mb-5">
          <DisclosureCard
            audience="family"
            headline="Why you're getting this letter"
            summary={
              <>
                Before the school changes how your child is identified,
                evaluated, placed, or served, federal law says they have to
                tell you in writing — what they want to do, why, and what
                other options they thought about. That's this letter.
              </>
            }
            citation={{
              ref: "34 CFR §300.503(b) / OBL-014",
              text: 'Written notice that meets the requirements of paragraph (b) of this section must be given to the parents of a child with a disability a reasonable time before the public agency—(1) Proposes to initiate or change the identification, evaluation, or educational placement of the child or the provision of FAPE to the child; or (2) Refuses to initiate or change the identification, evaluation, or educational placement of the child or the provision of FAPE to the child.',
            }}
          />
        </div>

        <article
          className="space-y-4 rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {pwn.actionDescription ? (
            <Block label="What the team is proposing">
              {pwn.actionDescription}
            </Block>
          ) : null}
          {pwn.rationale ? (
            <Block label="Why the team is proposing this">
              {pwn.rationale}
            </Block>
          ) : null}
          {pwn.otherRelevantFactors ? (
            <Block label="Other things worth knowing">
              {pwn.otherRelevantFactors}
            </Block>
          ) : null}
          {pwn.parentAssistanceSources ? (
            <Block label="Help available to you">
              {pwn.parentAssistanceSources}
            </Block>
          ) : null}
        </article>

        {search?.ok ? (
          <CalmBanner tone="success">
            <CheckCircle2 size={14} strokeWidth={2} />
            Thanks — we recorded that you saw this letter.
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
            Acknowledged{" "}
            {pwn.acknowledgedAt ? formatLong(pwn.acknowledgedAt) : ""}
          </p>
        ) : pwn.deliveredAt ? (
          <form
            action={async () => {
              "use server";
              await acknowledgePwnAction(pwnId);
            }}
            className="mt-6 flex items-center gap-3"
          >
            <button
              type="submit"
              {...actAttrs("pwn.acknowledge", { subjectId: pwnId })}
              className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              I&rsquo;ve read this letter
            </button>
            <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
              You can still message the team with questions.
            </span>
          </form>
        ) : (
          <p
            className="mt-6 inline-flex items-center gap-2 rounded-md px-3 py-1 text-xs"
            style={{ background: "#f0f0f3", color: "var(--shell-muted)" }}
          >
            This letter hasn&rsquo;t been delivered yet.
          </p>
        )}
      </div>
    </FamilyShell>
  );
}

function Block({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </div>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {children}
      </p>
    </div>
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

function plainTitle(triggerEvent: string, triggerScope: string): string {
  // Family-voice: "What the team is proposing" with plain-language scope.
  // No "PWN", no "trigger event" jargon.
  const action =
    triggerEvent.startsWith("propose")
      ? "The team wants to"
      : "The team is declining to";
  const scope =
    triggerScope === "identification"
      ? "look at whether your child needs supports"
      : triggerScope === "evaluation"
        ? "evaluate your child"
        : triggerScope === "placement"
          ? "change where your child gets supports"
          : triggerScope === "fape_provision"
            ? "change the services your child receives"
            : "make a change";
  return triggerEvent.startsWith("propose")
    ? `${action} ${scope}.`
    : `${action} ${scope}.`;
}

function formatLong(at: Date): string {
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function formatProposed(dateLike: string | Date): string {
  const d = dateLike instanceof Date ? dateLike : new Date(dateLike);
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
}
