// MeetingDetailView — presentation for the meeting detail page. Dumb: renders
// a (ready) MeetingDetailVM, no API access (component-logic-separation.md).
// Date formatting + attendance-status copy live here (presentation); the
// breadcrumb arrives pre-rendered from the thin page.
import type { ReactNode } from "react";
import {
  Badge,
  Eyebrow,
  PageHeader,
  PageShell,
  Text,
  WorkspaceCard,
} from "@plugin/ui";
import type {
  MeetingAttendeeVM,
  MeetingDetailVM,
} from "./meetingDetailViewModel.js";

function shortDateTime(iso: string | null): string {
  if (iso === null) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function attendanceStatus(a: MeetingAttendeeVM): string {
  if (a.attended) return "Attended";
  if (a.excused !== undefined) {
    const written = a.excused.writtenInputProvided
      ? " (written input on file)"
      : "";
    return `Excused ${shortDateTime(a.excused.excusedAt)}${written}`;
  }
  return "Did not attend";
}

type ReadyVM = Extract<MeetingDetailVM, { kind: "ready" }>;

export function MeetingDetailView({
  vm,
  breadcrumb,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  return (
    <PageShell width="reading">
      <main
        data-component="meeting-detail-page"
        style={{ display: "flex", flexDirection: "column", gap: 20 }}
      >
        <PageHeader
          eyebrow="Meeting"
          title={vm.title}
          subtitle={`${shortDateTime(vm.scheduledAt)} · ${vm.location || "(location not set)"}`}
          breadcrumb={breadcrumb}
          metaLine={<Badge tone={vm.pill.tone}>{vm.pill.label}</Badge>}
        />

        <WorkspaceCard label="When + where">
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "180px 1fr",
              gap: "10px 16px",
              margin: 0,
            }}
          >
            <Term label="Scheduled" />
            <Detail>{shortDateTime(vm.scheduledAt)}</Detail>
            <Term label="Location" />
            <Detail>{vm.location || "(not set)"}</Detail>
            <Term label="Convened" />
            <Detail>{shortDateTime(vm.convenedAt)}</Detail>
            {vm.recessStartedAt !== null && (
              <>
                <Term label="Recessed at" />
                <Detail>{shortDateTime(vm.recessStartedAt)}</Detail>
              </>
            )}
            <Term label="Adjourned" />
            <Detail>{shortDateTime(vm.adjournedAt)}</Detail>
          </dl>
        </WorkspaceCard>

        <WorkspaceCard label={`Attendance · ${String(vm.attendees.length)}`}>
          {vm.attendees.length === 0 ? (
            <Text role="meta" as="p">
              <em>
                No attendance recorded yet. The convene/attendance affordances
                land in the next slice; for now the page is read-only.
              </em>
            </Text>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {vm.attendees.map((a) => (
                <div
                  key={a.key}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    padding: "10px 14px",
                    border: "1px solid var(--ui-hairline-soft)",
                    borderRadius: 6,
                    gap: 12,
                  }}
                >
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 2 }}
                  >
                    <Text role="body-row" as="span">
                      {a.name}
                    </Text>
                    <Eyebrow tone="muted" as="span">
                      {a.role}
                    </Eyebrow>
                  </div>
                  <Text role="meta" as="span">
                    {attendanceStatus(a)}
                  </Text>
                </div>
              ))}
            </div>
          )}
        </WorkspaceCard>

        <WorkspaceCard label="IEP this meeting is about">
          {vm.iepLink !== undefined ? (
            <a
              href={vm.iepLink.href}
              data-component="meeting-detail-iep-link"
              style={{
                color: "var(--ui-accent-strong)",
                textDecoration: "none",
              }}
            >
              {vm.iepLink.title} →
            </a>
          ) : (
            <Text role="meta" as="span">
              <em>(IEP doc not found)</em>
            </Text>
          )}
          {vm.iepDocVersionN !== null && (
            <Text role="meta" as="p">
              At version {String(vm.iepDocVersionN)} of the IEP body.
            </Text>
          )}
        </WorkspaceCard>

        <WorkspaceCard label="Workflow">
          <a
            href={vm.workflowHref}
            data-component="meeting-detail-workflow-link"
            style={{
              color: "var(--ui-accent-strong)",
              textDecoration: "none",
            }}
          >
            Open ARD workflow →
          </a>
        </WorkspaceCard>
      </main>
    </PageShell>
  );
}

function Term({ label }: { readonly label: string }): ReactNode {
  return (
    <dt>
      <Eyebrow tone="muted" as="span">
        {label}
      </Eyebrow>
    </dt>
  );
}

function Detail({ children }: { readonly children: ReactNode }): ReactNode {
  return <dd style={{ margin: 0 }}>{children}</dd>;
}
