// Labels delegated to @iep/domain/consent so the schema-drift test at
// packages/data/src/schema/consent-labels-drift.test.ts asserts every
// consent_type enum value has a parent-facing string. Adding a new
// consent_type to the schema without updating the label map breaks
// the build instead of shipping raw underscore-stripped vocabulary.
import { consentTypeDetail, consentTypeLabel } from "@iep/domain/consent";
import { FamilyShell } from "../../../components/shell/family-shell";
import { getServices } from "../../../lib/composition";
import { parentNav } from "../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";
import { ConsentDecisionRow } from "./consent-row";

const nav = parentNav;

export default async function ConsentsPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  const consents = studentIds.length
    ? await services.consents.listForStudents(services.db, studentIds)
    : [];

  const open = consents.filter((c) => c.status === "requested");
  const settled = consents.filter((c) => c.status !== "requested");

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <header className="mb-7">
          <div
            className="text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Permissions
          </div>
          <h1
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 28 }}
          >
            What the school is asking for.
          </h1>
          <p
            className="mt-2 text-sm leading-relaxed"
            style={{ color: "var(--shell-muted)" }}
          >
            Each permission below explains what the school wants to do, why,
            and what happens next. You can give permission, decline, or ask the
            team for more time.
          </p>
        </header>

        <Section
          title="Waiting on you"
          subtitle={
            open.length === 0
              ? "All caught up."
              : `${open.length} ${open.length === 1 ? "item" : "items"}`
          }
        >
          {open.length === 0 ? (
            <CalmCard>
              You&rsquo;re all caught up — nothing needs a decision right now.
            </CalmCard>
          ) : (
            <ul className="flex flex-col gap-3">
              {open.map((c) => (
                <ConsentDecisionRow
                  key={c.id}
                  id={c.id}
                  title={consentTypeLabel(c.consentType)}
                  detail={consentTypeDetail(c.consentType)}
                  status={c.status as "requested"}
                />
              ))}
            </ul>
          )}
        </Section>

        {settled.length > 0 && (
          <Section title="Already decided" subtitle={`${settled.length}`}>
            <ul
              className="overflow-hidden rounded-lg border bg-white"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              {settled.map((c, i) => (
                <li
                  key={c.id}
                  className="flex items-baseline gap-4 px-4 py-3"
                  style={{
                    borderTop:
                      i === 0 ? "none" : "1px solid var(--shell-hairline)",
                  }}
                >
                  <span
                    className="text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {consentTypeLabel(c.consentType)}
                  </span>
                  <span
                    className="ml-auto text-xs"
                    style={{ color: "var(--shell-muted)" }}
                  >
                    {settledLabel(c.status)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </FamilyShell>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-9">
      <header className="mb-3 flex items-baseline justify-between gap-4">
        <h2
          className="font-semibold tracking-tight"
          style={{ fontSize: 18, color: "var(--shell-ink)" }}
        >
          {title}
        </h2>
        <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
          {subtitle}
        </p>
      </header>
      {children}
    </section>
  );
}

function CalmCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-5 text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      {children}
    </div>
  );
}

function settledLabel(status: string): string {
  switch (status) {
    case "received":
      return "Permission granted";
    case "refused":
      return "Declined";
    case "revoked":
      return "Revoked";
    case "expired":
      return "Expired";
    case "not_required_exception":
      return "Not required";
    default:
      return status;
  }
}
