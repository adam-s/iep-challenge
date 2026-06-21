/**
 * /admin/persona — dev-mode persona switcher.
 *
 * Host-owned page (D.12). Reads cookies directly (host file, OK)
 * to resolve the current persona; lists available personas grouped
 * by kind; each card has a SwitchPersonaButton client component that
 * fires the setPersonaCookieAction server action.
 *
 * Iter 3 (IEP product loop): grouped by kind, added effective-rights
 * chip per persona. With 9 kinds, a flat grid was getting hard to
 * scan at a glance — the kind sections make the impersonation choice
 * legible by role.
 */
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Card,
  ListWorkspace,
  WidgetCard,
  WidgetStatRow,
  type PageRenderContext,
} from "@plugin/ui";
import type { Persona } from "@plugin/service-auth";
import {
  personasApiRef,
  type PersonaAffordances,
} from "@plugin/plugin-personas";
import { getHost } from "../boot.js";
import { SwitchPersonaButton } from "./SwitchPersonaButton.js";

/** Display label per persona kind — same source-of-truth shape as in
 * `@plugin/ui/PersonaSwitcher`. */
const KIND_DISPLAY_LABEL: Readonly<Record<string, string>> = {
  case_manager: "Case manager",
  special_ed_teacher: "Special education teacher",
  gen_ed_teacher: "General education teacher",
  related_service_provider: "Related service provider",
  family: "Family / guardian",
  student: "Student",
  administrator: "Administrator",
  evaluator: "Evaluator",
  auditor: "Auditor",
};

const KIND_ORDER: readonly string[] = [
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "related_service_provider",
  "family",
  "student",
  "administrator",
  "evaluator",
  "auditor",
];

/** Short rights-chip text — surfaces what the persona can do at a
 * glance. Keep tight: one or two abbreviations. */
function rightsChipText(
  kind: string,
  affordances: PersonaAffordances | undefined,
): string {
  const bits: string[] = [];
  if (kind === "administrator" || kind === "auditor") bits.push("universal");
  else if (kind === "student") bits.push("self");
  else if (kind === "family") bits.push("own students");
  else if (kind === "case_manager") bits.push("caseload");
  else if (kind === "special_ed_teacher") bits.push("caseload + classroom");
  else if (kind === "gen_ed_teacher") bits.push("classroom");
  else if (kind === "related_service_provider") bits.push("assigned students");
  else if (kind === "evaluator") bits.push("evaluations");
  if (affordances?.canAuthorBroadcasts) bits.push("broadcasts");
  if (affordances && !affordances.canAuthorThreads) bits.push("read-only");
  return bits.join(" · ");
}

function groupByKind(
  options: readonly Persona[],
): Array<readonly [string, readonly Persona[]]> {
  const buckets = new Map<string, Persona[]>();
  for (const opt of options) {
    const bucket = buckets.get(opt.kind);
    if (bucket === undefined) buckets.set(opt.kind, [opt]);
    else bucket.push(opt);
  }
  const ordered: Array<readonly [string, readonly Persona[]]> = [];
  for (const kind of KIND_ORDER) {
    const bucket = buckets.get(kind);
    if (bucket !== undefined) ordered.push([kind, bucket]);
  }
  for (const [kind, bucket] of buckets) {
    if (!KIND_ORDER.includes(kind)) ordered.push([kind, bucket]);
  }
  return ordered;
}

export async function PersonaSwitchPage(
  _ctx: PageRenderContext,
): Promise<ReactNode> {
  const host = await getHost();
  const { auth } = host;
  const personas = host.instance.apiRegistry.get(personasApiRef);
  const cookieStore = await cookies();
  const cookieAdapter = {
    cookies: {
      get(name: string) {
        const c = cookieStore.get(name);
        return c === undefined ? undefined : { value: c.value };
      },
    },
  };
  const current = await auth.getCurrentPersona(cookieAdapter);
  const options = await auth.listAvailablePersonas();
  const grouped = groupByKind(options);

  const kindCounts = new Map<string, number>();
  for (const p of options) {
    kindCounts.set(p.kind, (kindCounts.get(p.kind) ?? 0) + 1);
  }

  return (
    <ListWorkspace
      titleBar={{
        icon: "👤",
        title: "Switch persona",
        meta: (
          <span>
            {current !== null
              ? `Currently signed in as ${current.displayName}. Click a card to swap; the next request runs as that persona.`
              : "Dev-mode persona switcher. Click a card to set the viewerId cookie; the next request resolves to that persona."}
          </span>
        ),
        actions: (
          <Link href="/admin" className="text-accent">
            ← admin
          </Link>
        ),
      }}
      centerVariant="raw"
      right={
        <WidgetCard
          title="Persona directory"
          subtitle={`${options.length} persona${options.length === 1 ? "" : "s"}`}
        >
          <ul className="flex flex-col gap-2">
            <WidgetStatRow
              label="Total personas"
              value={String(options.length)}
            />
            <WidgetStatRow
              label="Distinct kinds"
              value={String(kindCounts.size)}
            />
            {current !== null && (
              <WidgetStatRow
                label="You are"
                value={current.displayName.split(" ")[0] ?? current.displayName}
              />
            )}
          </ul>
        </WidgetCard>
      }
      center={
        <div data-persona-list className="flex flex-col gap-8">
        {grouped.map(([kind, opts]) => {
          const affordances = personas.getAffordances(kind);
          return (
            <section key={kind} data-persona-kind-section={kind}>
              <h2
                className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted"
                
              >
                {KIND_DISPLAY_LABEL[kind] ?? kind}
              </h2>
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {opts.map((p) => {
                  const isCurrent = current?.id === p.id;
                  return (
                    <Card
                      as="li"
                      key={p.id}
                      data-persona-row
                      data-persona-id={p.id}
                      data-persona-current={isCurrent ? "true" : "false"}
                      className="p-4"
                      style={
                        isCurrent
                          ? {
                              borderColor: "var(--ui-accent)",
                              borderWidth: "2px",
                            }
                          : undefined
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-sm font-semibold text-ink"
                            
                          >
                            {p.displayName}
                          </div>
                          <div
                            className="mt-0.5 font-mono text-xs text-subtle"
                            
                          >
                            {p.id}
                          </div>
                          <div
                            data-persona-rights-chip
                            className="mt-1.5 inline-flex items-center rounded px-1.5 py-0.5 text-label font-medium"
                            style={{
                              background: "var(--ui-canvas)",
                              border: "1px solid var(--ui-hairline)",
                              color: "var(--ui-muted)",
                            }}
                          >
                            {rightsChipText(kind, affordances) || "—"}
                          </div>
                        </div>
                        <SwitchPersonaButton
                          personaId={p.id}
                          disabled={isCurrent}
                        />
                      </div>
                    </Card>
                  );
                })}
              </ul>
            </section>
          );
        })}
        </div>
      }
    />
  );
}
