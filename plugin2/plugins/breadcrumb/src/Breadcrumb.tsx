import type { ReactNode } from "react";
import styles from "./Breadcrumb.module.css";
import type { BreadcrumbSegment } from "./types.js";

interface BreadcrumbProps {
  readonly segments: readonly BreadcrumbSegment[];
}

export function Breadcrumb(props: BreadcrumbProps): ReactNode {
  return (
    <nav
      aria-label="Breadcrumb"
      data-component="breadcrumb"
      className={styles.crumbs}
    >
      {props.segments.map((seg, i) => {
        const isLast = i === props.segments.length - 1;
        return (
          <span key={`${seg.label}-${String(i)}`} className={styles.segment}>
            {seg.href !== undefined && !isLast ? (
              <a href={seg.href} className={styles.link}>
                {seg.label}
              </a>
            ) : (
              <span
                className={`${styles.label} ${isLast ? styles["label--current"] : ""}`}
              >
                {seg.label}
              </span>
            )}
            {!isLast && (
              <span aria-hidden="true" className={styles.separator}>
                ›
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
