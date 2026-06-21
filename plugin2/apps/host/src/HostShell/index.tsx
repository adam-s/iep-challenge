import type { ReactNode } from "react";
import type { Persona } from "@plugin/core";
import type { NavItemData } from "@plugin/ui";
import { SidebarNav } from "./SidebarNav.js";
import { GlobalTopBar } from "./GlobalTopBar.js";
import styles from "./HostShell.module.css";

interface HostShellProps {
  readonly navItems: readonly NavItemData[];
  readonly currentPath: string;
  readonly currentPersona: Persona | null;
  readonly availablePersonas: readonly Persona[];
  readonly children: ReactNode;
}

export function HostShell(props: HostShellProps): ReactNode {
  return (
    <div data-component="host-shell" className={styles.shell}>
      <SidebarNav items={props.navItems} currentPath={props.currentPath} />
      <div className={styles.rightColumn}>
        <GlobalTopBar
          currentPersona={props.currentPersona}
          availablePersonas={props.availablePersonas}
        />
        <div className={styles.pageArea}>{props.children}</div>
      </div>
    </div>
  );
}
