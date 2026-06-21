/**
 * MeetingRow — one row in the meetings index list. State chip on the
 * right; subject + scheduled-at on the left. Used by /meetings.
 */
import type { ReactNode } from "react";
import { MeetingStateChip } from "./MeetingStateChip.js";

export interface MeetingRowData {
  readonly meetingId: string;
  readonly studentId: string;
  readonly studentDisplayName?: string | null;
  readonly state: string;
  readonly scheduledAt: string | null;
  readonly createdAt: string;
}

export interface MeetingRowProps {
  row: MeetingRowData;
  href?: string;
  linkComponent?: (props: {
    href: string;
    className: string;
    style: React.CSSProperties;
    children: ReactNode;
  }) => ReactNode;
}

export function MeetingRow({ row, href, linkComponent }: MeetingRowProps): ReactNode {
  const className =
    "flex items-center gap-3 rounded-md border px-4 py-3 transition-colors hover:bg-[var(--ui-canvas-soft)]";
  const style = {
    borderColor: "var(--ui-hairline)",
    background: "var(--ui-surface)",
  } satisfies React.CSSProperties;

  const inner = (
    <>
      <div className="min-w-0 flex-1">
        <div
          className="truncate text-sm font-medium text-ink"
          
        >
          {row.studentDisplayName ?? row.studentId}
        </div>
        <div
          className="mt-0.5 text-xs text-subtle"
          
        >
          {row.scheduledAt !== null
            ? `Scheduled ${new Date(row.scheduledAt).toLocaleDateString()}`
            : "Not yet scheduled"}
          {" · "}
          Created {new Date(row.createdAt).toLocaleDateString()}
        </div>
      </div>
      <MeetingStateChip state={row.state} />
    </>
  );

  if (linkComponent !== undefined && href !== undefined) {
    return <>{linkComponent({ href, className, style, children: inner })}</>;
  }
  if (href !== undefined) {
    return (
      <a href={href} className={className} style={style}>
        {inner}
      </a>
    );
  }
  return (
    <div className={className} style={style}>
      {inner}
    </div>
  );
}
