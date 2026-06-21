import type { Goal, SupportObligation } from "@iep/data";
import { FamilyShell } from "../../../components/shell/family-shell";
import { EmptyRow } from "../../../components/ui/empty-row";
import { getServices } from "../../../lib/composition";
import { parentNav } from "../../../lib/parent-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

const nav = parentNav;

export default async function ParentPlanPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["guardian"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);
  const scope = services.rights.deriveVisibility(persona, edges);
  const studentIds = Array.from(scope.studentIds);

  if (studentIds.length === 0) {
    return (
      <FamilyShell persona={persona} nav={nav}>
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10">
          <NoChildState />
        </div>
      </FamilyShell>
    );
  }

  // For now assume one child per guardian. When a guardian has multiple
  // students, a chooser surface lifts in a later batch.
  const [child] = await services.students.listStudentsById(
    services.db,
    studentIds,
  );
  if (!child) {
    return (
      <FamilyShell persona={persona} nav={nav}>
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10">
          <NoChildState />
        </div>
      </FamilyShell>
    );
  }

  // Latest effective version is the source of truth; fall back to most
  // recent version when there is no effective one (drafts in flight).
  let version = await services.ieps.getLatestEffectiveVersionForStudent(
    services.db,
    child.id,
  );
  let approved = true;
  if (!version) {
    const rows = await services.ieps.listForStudents(services.db, [child.id]);
    version = rows[0]?.version;
    approved = false;
  }

  if (!version) {
    return (
      <FamilyShell persona={persona} nav={nav}>
        <div className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10">
          <Header child={child} subtitle="The team is still building the plan." />
          <NoPlanState />
        </div>
      </FamilyShell>
    );
  }

  const [goals, supports] = await Promise.all([
    services.ieps.listGoals(services.db, version.id),
    services.ieps.listSupports(services.db, version.id),
  ]);

  // Group supports by type so each section header is meaningful to the
  // family. Order matters: accommodations first (most familiar), then
  // supplementary aids, modifications, AT, school-personnel supports.
  const grouped = groupSupports(supports);

  return (
    <FamilyShell persona={persona} nav={nav}>
      <div
        className="mx-auto max-w-3xl px-4 py-7 md:px-8 md:py-10"
        style={{ color: "var(--shell-ink)" }}
      >
        <Header
          child={child}
          subtitle={
            approved
              ? `This is what the team agreed to at ${child.givenName}'s last meeting.`
              : "The plan below is a draft. The team will sign it at the next meeting before it takes effect."
          }
        />

        <Section
          title="What the team is working on with your child"
          intro="Each goal is something the team measures over the year. Baseline is where your child is today; target is where the team is aiming."
        >
          {goals.length === 0 ? (
            <EmptyRow label="No goals on the plan yet." />
          ) : (
            <ul className="space-y-3">
              {goals.map((g) => (
                <GoalCard key={g.id} goal={g} />
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="Supports your child gets"
          intro="Anything written here, the team is expected to provide every school day. If something on this list isn't happening, tell the case manager."
        >
          {supports.length === 0 ? (
            <EmptyRow label="No supports recorded on the plan yet." />
          ) : (
            <div className="space-y-5">
              {grouped.map((g) => (
                <SupportGroup key={g.key} title={g.title} rows={g.rows} />
              ))}
            </div>
          )}
        </Section>
      </div>
    </FamilyShell>
  );
}

function Header({
  child,
  subtitle,
}: {
  child: { givenName: string; familyName: string };
  subtitle: string;
}) {
  return (
    <header className="mb-7">
      <div
        className="text-[10px] font-medium uppercase tracking-[0.16em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Family portal · The plan
      </div>
      <h1
        className="mt-2 font-semibold tracking-tight"
        style={{ fontSize: 28 }}
      >
        {child.givenName} {child.familyName}
      </h1>
      <p
        className="mt-2 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {subtitle}
      </p>
    </header>
  );
}

function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-9">
      <h2
        className="font-semibold tracking-tight"
        style={{ fontSize: 18 }}
      >
        {title}
      </h2>
      <p
        className="mb-4 mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {intro}
      </p>
      {children}
    </section>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  return (
    <li
      className="rounded-lg border bg-white p-4"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {goal.domain}
      </div>
      <p
        className="mt-1 text-sm leading-relaxed"
        style={{ color: "var(--shell-ink)" }}
      >
        {goal.statement}
      </p>
      {(goal.baseline || goal.target) && (
        <dl
          className="mt-3 grid grid-cols-1 gap-2 border-t pt-3 md:grid-cols-2"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {goal.baseline ? (
            <div>
              <dt
                className="text-[10px] uppercase tracking-[0.08em]"
                style={{ color: "var(--shell-muted)" }}
              >
                Where {goal.domain} is today
              </dt>
              <dd className="mt-0.5 text-xs" style={{ color: "var(--shell-ink)" }}>
                {goal.baseline}
              </dd>
            </div>
          ) : null}
          {goal.target ? (
            <div>
              <dt
                className="text-[10px] uppercase tracking-[0.08em]"
                style={{ color: "var(--shell-muted)" }}
              >
                Where the team is aiming
              </dt>
              <dd className="mt-0.5 text-xs" style={{ color: "var(--shell-ink)" }}>
                {goal.target}
              </dd>
            </div>
          ) : null}
        </dl>
      )}
    </li>
  );
}

const SUPPORT_GROUP_ORDER: { key: string; title: string; types: string[] }[] = [
  {
    key: "accommodations",
    title: "Accommodations",
    types: ["accommodation"],
  },
  {
    key: "aids",
    title: "Supplementary aids",
    types: ["supplementary_aid"],
  },
  {
    key: "modifications",
    title: "Modifications",
    types: ["modification"],
  },
  {
    key: "tech",
    title: "Assistive technology",
    types: ["assistive_technology"],
  },
  {
    key: "personnel",
    title: "Supports for school staff",
    types: ["support_for_school_personnel"],
  },
];

function groupSupports(supports: SupportObligation[]) {
  return SUPPORT_GROUP_ORDER.flatMap((g) => {
    const rows = supports.filter((s) => g.types.includes(s.supportType));
    if (rows.length === 0) return [];
    return [{ key: g.key, title: g.title, rows }];
  });
}

function SupportGroup({
  title,
  rows,
}: {
  title: string;
  rows: SupportObligation[];
}) {
  return (
    <div>
      <h3
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {title}
      </h3>
      <ul
        className="mt-2 divide-y rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {rows.map((s) => (
          <li key={s.id} className="px-4 py-3">
            <p className="text-sm" style={{ color: "var(--shell-ink)" }}>
              {s.description}
            </p>
            {(s.settingScope || s.frequency) && (
              <p
                className="mt-1 text-xs"
                style={{ color: "var(--shell-muted)" }}
              >
                {[s.settingScope, s.frequency].filter(Boolean).join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function NoChildState() {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-8 text-center text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      We can&rsquo;t see a child connected to your account. If that&rsquo;s
      wrong, contact the school office.
    </div>
  );
}

function NoPlanState() {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-8 text-center text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      The team is still putting the plan together. You&rsquo;ll see it here
      once the next planning meeting wraps up.
    </div>
  );
}
