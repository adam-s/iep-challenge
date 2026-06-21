import type { ReactNode } from "react";
import styles from "./MetadataColumn.module.css";

interface MetadataColumnProps {
  readonly children: ReactNode;
}

export function MetadataColumn(props: MetadataColumnProps): ReactNode {
  return (
    <aside data-component="metadata-column" className={styles.column}>
      {props.children}
    </aside>
  );
}
