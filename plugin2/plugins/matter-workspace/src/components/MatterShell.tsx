import type { ReactNode } from "react";
import { Eyebrow, RightRail } from "@plugin/ui";
import type { ActivityItem, MatterIdentity } from "../mockData.js";
import type { MatterStatusPill } from "../mockData.js";
import { MatterIdentityStrip } from "./MatterIdentityStrip.js";
import { TabStrip, type Tab } from "./TabStrip.js";
import { ActivityFeed } from "./ActivityFeed.js";
import styles from "./MatterShell.module.css";

interface MatterShellProps {
  readonly matter: MatterIdentity;
  readonly activeTabId: string;
  readonly statusPills: readonly MatterStatusPill[];
  readonly activity: readonly ActivityItem[];
  readonly rightRailContent?: ReactNode;
  readonly breadcrumb?: ReactNode;
  readonly children: ReactNode;
}

export function MatterShell(props: MatterShellProps): ReactNode {
  const { matter } = props;

  
  
  const tabs: readonly Tab[] = [
    { id: "overview", label: "Overview", href: `/matters/${matter.id}` },
    {
      id: "files",
      label: "Files",
      href: `/matters/${matter.id}?tab=files`,
    },
  ];

  return (
    <div data-matter-shell-content data-component="matter-shell" className={styles.shell}>
      <div className={styles.main}>
        <MatterIdentityStrip
          matter={matter}
          statusPills={props.statusPills}
          {...(props.breadcrumb !== undefined ? { breadcrumb: props.breadcrumb } : {})}
        />
        <TabStrip tabs={tabs} activeTabId={props.activeTabId} />
        <main className={styles.body}>{props.children}</main>
      </div>
      <RightRail>
        {props.rightRailContent ?? <DefaultActivity items={props.activity} />}
      </RightRail>
    </div>
  );
}

function DefaultActivity(props: { items: readonly ActivityItem[] }): ReactNode {
  return (
    <>
      <Eyebrow>Activity</Eyebrow>
      <ActivityFeed items={props.items} />
    </>
  );
}
