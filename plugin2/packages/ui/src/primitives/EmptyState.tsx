import type { ReactNode } from "react";
import { Text } from "./Text.js";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  readonly children: ReactNode;
}

export function EmptyState(props: EmptyStateProps): ReactNode {
  // `as="div"` (not "p"): callers pass either bare strings or block
  // children like <Text as="p">. A <p> wrapper makes the latter a
  // <p>-in-<p> hydration error; a <div> legally contains both.
  return (
    <div data-component="empty-state" className={styles.root}>
      <Text role="meta" as="div">
        {props.children}
      </Text>
    </div>
  );
}
