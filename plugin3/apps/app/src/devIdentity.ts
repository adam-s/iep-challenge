/**
 * The dev IdentityApi implementation — the app's identity source while there is no
 * real auth. The impersonation roster is DYNAMIC: it's fetched once at boot from
 * the dev-only `/api/dev/personas` endpoint (every seeded person), so you can act
 * as any student's actual guardian/teacher/case-manager — not a hardcoded few. The
 * active persona is PERSISTED in localStorage, so a reload keeps who you are. The
 * tRPC clients read `getPrincipal()` to stamp `x-keystone-persona`; prod swaps a
 * real impl behind the same `identityApiRef`.
 */
import type { IdentityApi, Principal, SwitchablePersona } from "@keystone/frontend-plugin-api";

const STORAGE_KEY = "ks.dev.persona";
// A sync default so the app has an actor before the roster loads (the primary case
// manager — the seeded caseload's owner). Overridden by the persisted choice.
const DEFAULT: Principal = { id: "casey", kind: "case_manager" };

function isPrincipal(v: unknown): v is Principal {
  return typeof v === "object" && v !== null && typeof (v as Principal).id === "string" && typeof (v as Principal).kind === "string";
}

function loadPersisted(): Principal | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return isPrincipal(parsed) ? { id: parsed.id, kind: parsed.kind } : undefined;
  } catch {
    return undefined;
  }
}

export function createDevIdentityApi(): IdentityApi {
  let current: Principal = loadPersisted() ?? DEFAULT;
  let personas: ReadonlyArray<SwitchablePersona> = [];
  const subscribers = new Set<() => void>();
  const notify = (): void => {
    for (const cb of subscribers) cb();
  };

  // Load the impersonation roster (dev-only endpoint); notify so the switcher fills.
  // Absent endpoint (e.g. prod) → empty switcher; the app still works.
  void fetch("/api/dev/personas")
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : []))
    .then((list) => {
      if (Array.isArray(list)) {
        personas = list.filter((p): p is SwitchablePersona => isPrincipal(p) && typeof (p as SwitchablePersona).displayName === "string");
        notify();
      }
    })
    .catch(() => {
      /* roster unavailable — switcher stays empty, app unaffected */
    });

  return {
    getPrincipal: () => current,
    setPersona: (p) => {
      current = { id: p.id, kind: p.kind };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      } catch {
        /* private mode / no storage — persona just won't persist */
      }
      notify();
    },
    availablePersonas: () => personas,
    subscribe: (cb) => {
      subscribers.add(cb);
      return () => {
        subscribers.delete(cb);
      };
    },
  };
}
