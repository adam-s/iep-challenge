import type { ReactNode } from "react";
import { Eyebrow, type EyebrowTone } from "./Eyebrow.js";
import styles from "./PageHeader.module.css";

interface PageHeaderProps {
  readonly eyebrow?: string;
  readonly eyebrowTone?: EyebrowTone;
  readonly title: string;
   
  readonly subtitle?: string;
   
  readonly action?: ReactNode;
   
  readonly leading?: ReactNode;
   
  readonly metaLine?: ReactNode;
   
  readonly breadcrumb?: ReactNode;
}

export function PageHeader(props: PageHeaderProps): ReactNode {
  return (
    <header data-component="page-header" className={styles.header}>
      <div className={styles.row}>
        {props.leading !== undefined && (
          <div className={styles.leading}>{props.leading}</div>
        )}
        <div className={styles.titleColumn}>
          {props.eyebrow !== undefined && (
            <Eyebrow
              {...(props.eyebrowTone !== undefined
                ? { tone: props.eyebrowTone }
                : {})}
            >
              {props.eyebrow}
            </Eyebrow>
          )}
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{props.title}</h1>
            {props.subtitle !== undefined && (
              <span className={styles.subtitle}>{props.subtitle}</span>
            )}
            {props.action !== undefined && (
              <div className={styles.action}>{props.action}</div>
            )}
          </div>
          {props.metaLine !== undefined && (
            <div className={styles.metaLine}>{props.metaLine}</div>
          )}
          {props.breadcrumb !== undefined && (
            <div className={styles.breadcrumbSlot}>{props.breadcrumb}</div>
          )}
        </div>
      </div>
    </header>
  );
}
