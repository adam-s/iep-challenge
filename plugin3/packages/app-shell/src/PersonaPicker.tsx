/**
 * Dev persona picker — the shell's account control while there's no real auth.
 * A custom button + menu (no design-system import; the shell is deliberately
 * design-system-free), ported from plugin2's PersonaPicker UX: an avatar + name
 * + kind trigger that opens the impersonation roster (every seeded person, fetched
 * dynamically). Selecting one calls the dev IdentityApi's `setPersona`, which
 * notifies subscribers (`useIdentity` re-renders and the tRPC clients re-stamp the
 * persona header) — no page reload, and the choice persists (localStorage). The
 * roster loads async, so the list is reactive (useSyncExternalStore). Per browser
 * profile: two browser CONTEXTS are two people (the cross-role test harness uses this).
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from "react";
import { useIdentity, type IdentityApi } from "@keystone/frontend-plugin-api";

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase() || "?";
}

function kindLabel(kind: string): string {
  return kind.replace(/_/g, " ");
}

export function PersonaPicker(props: { readonly identity: IdentityApi }): ReactElement {
  const current = useIdentity();
  // Reactive: the roster loads async, so re-render when it (or the persona) changes.
  const personas = useSyncExternalStore(props.identity.subscribe, () => props.identity.availablePersonas());
  const currentName = personas.find((p) => p.id === current.id)?.displayName ?? current.id;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="ks-persona" ref={rootRef}>
      <button
        type="button"
        className="ks-persona__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        data-component="persona-picker-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="ks-persona__avatar" aria-hidden="true">
          {initials(currentName)}
        </span>
        <span className="ks-persona__name">{currentName}</span>
        <span className="ks-persona__kind">{kindLabel(current.kind)}</span>
        <span className="ks-persona__caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {open ? (
        <div role="menu" className="ks-persona__menu">
          <div className="ks-persona__menulabel">Switch persona (dev)</div>
          {personas.map((p) => {
            const active = p.id === current.id;
            return (
              <button
                key={p.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                className="ks-persona__item"
                data-component="persona-picker-item"
                data-persona-id={p.id}
                data-component-active={active ? "true" : "false"}
                onClick={() => {
                  props.identity.setPersona(p);
                  setOpen(false);
                }}
              >
                <span className="ks-persona__avatar" aria-hidden="true">
                  {initials(p.displayName)}
                </span>
                <span className="ks-persona__itembody">
                  <span className="ks-persona__name">{p.displayName}</span>
                  <span className="ks-persona__kind">{kindLabel(p.kind)}</span>
                </span>
                {active ? (
                  <span className="ks-persona__check" aria-hidden="true">
                    ✓
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
