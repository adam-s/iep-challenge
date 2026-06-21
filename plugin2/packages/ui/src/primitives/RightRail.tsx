import type { ReactNode } from "react";
import styles from "./RightRail.module.css";

interface RightRailProps {
  readonly children: ReactNode;
}

export function RightRail(props: RightRailProps): ReactNode {
  return (
    <aside data-component="right-rail" className={styles.rail}>
      {props.children}
    </aside>
  );
}
