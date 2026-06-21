"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Avatar, personaKindToAvatarTone } from "@plugin/ui";
import type { Persona, PersonaKind } from "@plugin/core";
import { setPersonaCookieAction } from "../../app/actions.js";
import styles from "./PersonaPicker.module.css";

interface PersonaPickerProps {
  readonly currentPersona: Persona | null;
  readonly availablePersonas: readonly Persona[];
}

function initialsOf(displayName: string): string {
  const parts = displayName.replace(/\([^)]*\)/g, "").trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "?";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return `${first}${last !== first ? last : ""}`.toUpperCase();
}

function kindLabel(kind: PersonaKind): string {
  return kind.replace(/_/g, " ");
}

export function PersonaPicker(props: PersonaPickerProps): ReactNode {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function selectPersona(id: string) {
    setError(null);
    startTransition(async () => {
      const result = await setPersonaCookieAction(id);
      if (!result.ok) {
        setError(result.error ?? "Unknown error");
        return;
      }
      setOpen(false);
      window.location.reload();
    });
  }

  const current = props.currentPersona;
  const tone =
    current !== null ? personaKindToAvatarTone(current.kind) : ("warn" as const);

  return (
    <div className={styles.root}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        data-component="persona-picker-trigger"
        className={styles.trigger}
      >
        <Avatar
          initials={current !== null ? initialsOf(current.displayName) : "?"}
          tone={tone}
          size={24}
        />
        {current !== null ? current.displayName : "Pick a persona"}
        <span aria-hidden="true" className={styles.caret}>
          ▼
        </span>
      </button>
      {open && (
        <div role="menu" className={styles.menu}>
          {props.availablePersonas.map((p) => {
            const isActive = current?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="menuitem"
                onClick={() => selectPersona(p.id)}
                data-component="persona-picker-item"
                data-component-active={isActive ? "true" : "false"}
                className={`${styles.menuItem} ${isActive ? styles["menuItem--active"] : ""}`}
              >
                <Avatar
                  initials={initialsOf(p.displayName)}
                  tone={personaKindToAvatarTone(p.kind)}
                  size={24}
                />
                <span className={styles.menuItemBody}>
                  <span className={styles.menuItemName}>{p.displayName}</span>
                  <span className={styles.menuItemKind}>
                    {kindLabel(p.kind)}
                  </span>
                </span>
              </button>
            );
          })}
          {error !== null && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
