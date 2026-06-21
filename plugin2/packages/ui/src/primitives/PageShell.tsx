import type { ReactNode } from "react";
import styles from "./PageShell.module.css";

interface PageShellProps {
  readonly children: ReactNode;

  readonly scrollableBody?: boolean;
  // Content measure. "full" (default) fills the content area — for
  // list/scan surfaces. "reading" caps + centers the column at the
  // shared reading measure — for prose + form surfaces. The ONLY knob
  // for page width; no page sets max-width inline.
  readonly width?: "full" | "reading";
}

export function PageShell(props: PageShellProps): ReactNode {
  const scrollableBody = props.scrollableBody ?? true;
  const width = props.width ?? "full";
  return (
    <div data-component="page-shell" data-page-shell className={styles.shell}>
      <div
        data-page-body-wrapper
        data-scrollable={scrollableBody ? "true" : "false"}
        data-width={width}
        className={styles.body}
      >
        {props.children}
      </div>
    </div>
  );
}
