import type { ReactNode } from "react";
import styles from "./WorkspaceCard.module.css";

interface WorkspaceCardProps {
  readonly label: string;
  readonly count?: number;
  readonly action?: ReactNode;
  readonly children: ReactNode;
}

export function WorkspaceCard(props: WorkspaceCardProps): ReactNode {
  return (
    <section data-component="workspace-card" className={styles.card}>
      <header
        data-component="workspace-card-header"
        className={styles.header}
      >
        <h2 className={styles.label}>{props.label}</h2>
        {props.count !== undefined && (
          <span className={styles.count}>· {String(props.count)}</span>
        )}
        {props.action !== undefined && (
          <div className={styles.action}>{props.action}</div>
        )}
      </header>
      <div data-component="workspace-card-body" className={styles.body}>
        {props.children}
      </div>
    </section>
  );
}
