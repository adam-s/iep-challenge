import type { ReactNode } from "react";
import styles from "./TabStrip.module.css";

export interface Tab {
  readonly id: string;
  readonly label: string;
  readonly href: string;
}

interface TabStripProps {
  readonly tabs: readonly Tab[];
  readonly activeTabId: string;
}

export function TabStrip(props: TabStripProps): ReactNode {
  return (
    <nav
      aria-label="Matter sections"
      data-component="tab-strip"
      className={styles.strip}
    >
      {props.tabs.map((tab) => {
        const isActive = tab.id === props.activeTabId;
        return (
          <a
            key={tab.id}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            data-component="tab"
            data-component-active={isActive ? "true" : "false"}
            className={`${styles.tab} ${isActive ? styles["tab--active"] : ""}`}
          >
            {tab.label}
          </a>
        );
      })}
    </nav>
  );
}
