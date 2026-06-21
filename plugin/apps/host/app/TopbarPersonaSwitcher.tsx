"use client";

/**
 * Topbar persona switcher (iter 27 polish pass).
 *
 * Before: a native <select> rendering "Acting as: <Name>" + a tiny
 * dropdown. Functional but reads as MVP — and the persona-awareness
 * thesis is the demo, so the persona switcher itself has to feel
 * polished.
 *
 * After: a colored avatar with initials + bold name + role chip
 * visible in the topbar at all times, with a click-to-open dropdown
 * showing every persona grouped by kind. Built on <details> so it
 * gets native keyboard support (Enter / Escape) + browser focus
 * handling without a custom focus-trap.
 */
import { useCallback, useRef, useTransition, type ReactElement } from "react";
import type { PersonaOption } from "@plugin/ui";
import { setPersonaCookieAction } from "./actions";

interface Props {
  readonly current: PersonaOption | null;
  readonly options: readonly PersonaOption[];
}

const KIND_LABEL: Readonly<Record<string, string>> = {
  case_manager: "Case manager",
  special_ed_teacher: "Special ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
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

/**
 * Deterministic per-persona accent color so each persona has a
 * consistent avatar background across reloads. FNV-1a-ish hash into
 * a small palette tuned for the Editorial Minimalism aesthetic
 * (indigo, slate, teal, plum, amber, sage — all muted, never
 * saturated).
 */
const AVATAR_PALETTE: readonly { bg: string; fg: string }[] = [
  { bg: "#e0e7ff", fg: "#3730a3" }, // indigo
  { bg: "#f1f5f9", fg: "#334155" }, // slate
  { bg: "#ccfbf1", fg: "#115e59" }, // teal
  { bg: "#fce7f3", fg: "#9d174d" }, // plum
  { bg: "#fef3c7", fg: "#92400e" }, // amber
  { bg: "#dcfce7", fg: "#166534" }, // sage
  { bg: "#ede9fe", fg: "#5b21b6" }, // violet
  { bg: "#fee2e2", fg: "#991b1b" }, // rose
];

function avatarColorOf(id: string): { bg: string; fg: string } {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (
    AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length] ?? {
      bg: "#e0e7ff",
      fg: "#3730a3",
    }
  );
}

function initialsOf(displayName: string): string {
  const parts = displayName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0] ?? "?").slice(0, 2).toUpperCase();
  return (
    (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")
  ).toUpperCase();
}

function Avatar({
  persona,
  size,
}: {
  persona: PersonaOption;
  size: number;
}): ReactElement {
  const { bg, fg } = avatarColorOf(persona.id);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        background: bg,
        color: fg,
        fontSize: Math.max(10, size * 0.4),
        letterSpacing: "0.02em",
      }}
    >
      {initialsOf(persona.displayName)}
    </span>
  );
}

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
  for (const [kind, bucket] of buckets) {
    if (!KIND_ORDER.includes(kind)) ordered.push([kind, bucket]);
  }
  return ordered;
}

export function TopbarPersonaSwitcher(props: Props): ReactElement {
  const { current, options } = props;
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [pending, startTransition] = useTransition();

  const handleSelect = useCallback((personaId: string): void => {
    startTransition(async () => {
      await setPersonaCookieAction(personaId);
      if (detailsRef.current !== null) detailsRef.current.open = false;
      if (typeof window !== "undefined") window.location.reload();
    });
  }, []);

  const grouped = groupByKind(options);

  return (
    <details
      ref={detailsRef}
      data-persona-switcher
      className="relative"
    >
      <summary
        data-persona-switcher-trigger
        className="flex cursor-pointer list-none items-center gap-2.5 rounded-full px-2 py-1 transition-colors hover:bg-[var(--ui-canvas-soft)]"
        style={{ border: "1px solid var(--ui-hairline)" }}
      >
        {current !== null ? (
          <>
            <Avatar persona={current} size={28} />
            <span
              className="text-meta font-medium text-ink"
              
            >
              {current.displayName}
            </span>
          </>
        ) : (
          <>
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{
                background: "var(--ui-canvas-soft)",
                color: "var(--ui-muted)",
                fontSize: 11,
              }}
            >
              ?
            </span>
            <span
              className="pr-1 text-meta text-muted"
              
            >
              Choose a persona
            </span>
          </>
        )}
        <span
          aria-hidden="true"
          className="pr-1 text-xs text-subtle"
          
        >
          ⌄
        </span>
      </summary>

      <div
        data-persona-switcher-menu
        className="absolute right-0 z-50 mt-2 max-h-[70vh] w-[320px] overflow-y-auto rounded-lg shadow-lg"
        style={{
          background: "var(--ui-surface)",
          border: "1px solid var(--ui-hairline)",
          animation: "persona-menu-in 160ms cubic-bezier(0.16, 1, 0.3, 1)",
          transformOrigin: "top right",
        }}
      >
        {grouped.map(([kind, opts]) => (
          <div key={kind} data-persona-group={kind} className="p-1.5">
            <div
              className="px-2 py-1 text-label font-semibold uppercase tracking-eyebrow text-muted"
              
            >
              {KIND_LABEL[kind] ?? kind}
            </div>
            <ul>
              {opts.map((p) => {
                const isCurrent = current?.id === p.id;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      data-persona-option={p.id}
                      data-current={isCurrent ? "true" : "false"}
                      onClick={() => handleSelect(p.id)}
                      disabled={pending || isCurrent}
                      className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-[var(--ui-canvas-soft)]"
                      style={{
                        background: isCurrent
                          ? "var(--ui-accent-soft)"
                          : "transparent",
                        cursor:
                          pending || isCurrent ? "default" : "pointer",
                      }}
                    >
                      <Avatar persona={p} size={26} />
                      <span className="flex flex-col items-start leading-tight">
                        <span
                          className="text-meta font-medium"
                          style={{
                            color: isCurrent
                              ? "var(--ui-accent)"
                              : "var(--ui-ink)",
                          }}
                        >
                          {p.displayName}
                        </span>
                        <span
                          className="text-label text-subtle"
                          
                        >
                          {p.id}
                          {isCurrent ? " · acting as" : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <style>{`
        @keyframes persona-menu-in {
          from { opacity: 0; transform: scale(0.96) translateY(-4px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </details>
  );
}
