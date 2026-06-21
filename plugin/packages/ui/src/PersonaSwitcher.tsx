"use client";

/**
 * PersonaSwitcher — dev-mode dropdown for picking which persona the
 * host should treat the current request as coming from. Sets a cookie
 * by POSTing to a server action; the AuthService reads the cookie on
 * the next request.
 *
 * The component is intentionally thin — it doesn't know how to set
 * the cookie itself (that's a server action) and doesn't know how
 * to read the cookie (that's the server-side AuthService). It just
 * renders the list and dispatches the chosen id back through an
 * onSelect callback.
 */
import { useCallback, useState, useTransition, type ReactNode } from "react";

export interface PersonaOption {
  readonly id: string;
  readonly kind: string;
  readonly displayName: string;
}

export interface PersonaSwitcherProps {
  readonly current: PersonaOption | null;
  readonly options: readonly PersonaOption[];
  /** Called with the chosen persona id; typically a server action that sets the cookie + revalidates. */
  readonly onSelect: (personaId: string) => Promise<void> | void;
}

/**
 * Iter 3 (IEP product loop): human-readable label per persona kind
 * for the optgroup heading. Snake_case kind strings hide poorly
 * inside an HTML <select>. Keep this in sync with PERSONA_KINDS in
 * `@plugin/domain-rights/src/enums.ts`.
 */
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

/**
 * Sort order so the dropdown lists kinds in a meaningful sequence
 * rather than alphabetic: the most-frequently-impersonated personas
 * (case manager / sped + gen-ed teacher / family / student) sort
 * first; the rarer ones (auditor, evaluator) sort last.
 */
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

function groupByKind(
  options: readonly PersonaOption[],
): Array<readonly [string, readonly PersonaOption[]]> {
  const buckets = new Map<string, PersonaOption[]>();
  for (const opt of options) {
    const bucket = buckets.get(opt.kind);
    if (bucket === undefined) buckets.set(opt.kind, [opt]);
    else bucket.push(opt);
  }
  const ordered: Array<readonly [string, readonly PersonaOption[]]> = [];
  for (const kind of KIND_ORDER) {
    const bucket = buckets.get(kind);
    if (bucket !== undefined) ordered.push([kind, bucket]);
  }
  // Any unknown kinds (not in KIND_ORDER) sort last, alphabetically.
  for (const [kind, bucket] of buckets) {
    if (!KIND_ORDER.includes(kind)) ordered.push([kind, bucket]);
  }
  return ordered;
}

export function PersonaSwitcher(props: PersonaSwitcherProps): ReactNode {
  const { current, options, onSelect } = props;
  const [pending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<string>(current?.id ?? "");

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>): void => {
      const next = e.target.value;
      setSelectedId(next);
      startTransition(async () => {
        await onSelect(next);
      });
    },
    [onSelect],
  );

  const grouped = groupByKind(options);

  return (
    <label
      data-persona-switcher
      className="inline-flex items-center gap-2"
    >
      {current !== null && (
        <span
          className="text-xs text-muted"
          
        >
          Acting as
        </span>
      )}
      {current === null && (
        <span
          className="text-xs text-muted"
          
        >
          persona
        </span>
      )}
      <select
        value={selectedId}
        onChange={handleChange}
        disabled={pending}
        data-persona-switcher-select
        aria-label="Switch persona"
        className="rounded-md border px-2.5 py-1 text-xs"
        style={{
          borderColor: "var(--ui-hairline)",
          background: "var(--ui-surface)",
          color: "var(--ui-ink)",
          cursor: pending ? "wait" : "pointer",
        }}
      >
        <option value="" disabled>
          {pending ? "switching…" : "(none)"}
        </option>
        {grouped.map(([kind, opts]) => (
          <optgroup
            key={kind}
            label={KIND_DISPLAY_LABEL[kind] ?? kind}
          >
            {opts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
