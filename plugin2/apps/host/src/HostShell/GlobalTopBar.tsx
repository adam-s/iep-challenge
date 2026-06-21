import type { ReactNode } from "react";
import type { Persona } from "@plugin/core";
import { PersonaPicker } from "./PersonaPicker.js";
import styles from "./GlobalTopBar.module.css";

interface GlobalTopBarProps {
  readonly currentPersona: Persona | null;
  readonly availablePersonas: readonly Persona[];
}

export function GlobalTopBar(props: GlobalTopBarProps): ReactNode {
  return (
    <header
      data-component="global-topbar"
      data-global-topbar
      className={styles.bar}
    >
      <div className={styles.slot}>
        <PlaceholderSearch />
      </div>
      <PersonaPicker
        currentPersona={props.currentPersona}
        availablePersonas={props.availablePersonas}
      />
    </header>
  );
}

function PlaceholderSearch(): ReactNode {
  return (
    <div data-component="search" className={styles.search}>
      Search matters, documents, people…
    </div>
  );
}
