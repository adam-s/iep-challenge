// DocumentView — presentation for the document detail page. Dumb: renders a
// (ready) DocumentVM, no API/policy access (component-logic-separation.md).
// The four API-dependent leaves — breadcrumb, renderer body, IEP signature
// panel, comment rail — arrive pre-rendered as node props from the thin page;
// everything else (header, edit affordance, PWN/notice lifecycle cards,
// version list, metadata column) renders from the VM.
import type { ReactNode } from "react";
import {
  Badge,
  Button,
  DateTime,
  Eyebrow,
  KeyValueField,
  MetadataColumn,
  PageHeader,
  PageShell,
  PersonChip,
  Text,
  WorkspaceCard,
} from "@plugin/ui";
import { getParty, type Party } from "./mockData.js";
import type { DocumentVM } from "./documentViewModel.js";
import { PwnTransitions } from "./components/PwnTransitions.js";
import { sendMeetingNoticeAction } from "./meetingNoticeComposerActions.js";
import type { DocumentVersion } from "@plugin/document";
import styles from "./DocumentPage.module.css";

type ReadyVM = Extract<DocumentVM, { kind: "ready" }>;

export function DocumentView({
  vm,
  breadcrumb,
  body,
  signaturePanel,
  commentRail,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
  readonly body: ReactNode;
  readonly signaturePanel: ReactNode;
  readonly commentRail: ReactNode;
}): ReactNode {
  return (
    <PageShell>
      <main data-component="document-page" className={styles.main}>
        <PageHeader
          eyebrow={vm.typeLabel}
          title={vm.docTitle}
          breadcrumb={breadcrumb}
          {...(vm.pill !== undefined
            ? { metaLine: <Badge tone={vm.pill.tone}>{vm.pill.label}</Badge> }
            : {})}
          {...(vm.showEditButton
            ? {
                action: (
                  <a
                    href={vm.editHref}
                    data-act={vm.editAct}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "8px 14px",
                      borderRadius: 6,
                      background: "var(--ui-accent)",
                      color: "var(--ui-surface)",
                      fontSize: 14,
                      fontWeight: 500,
                      textDecoration: "none",
                    }}
                  >
                    {vm.editButtonLabel}
                  </a>
                ),
              }
            : vm.showIepLockedHint
              ? {
                  action: (
                    <span
                      data-act="iep.lockedHint"
                      style={{
                        fontSize: 13,
                        color: "var(--ui-muted)",
                        fontStyle: "italic",
                      }}
                    >
                      Finalized — file an amendment to propose changes.
                    </span>
                  ),
                }
              : {})}
        />
        <div className={styles.body}>
          {vm.selectedVersion !== undefined && (
            <div role="status" className={styles.versionBanner}>
              <span>
                Viewing{" "}
                <strong>v{String(vm.selectedVersion.versionN)}</strong> from{" "}
                <DateTime
                  iso={vm.selectedVersion.createdAt}
                  format="day"
                  role="body"
                />
                . Live document below has been updated since.
              </span>
              <a
                href={`/matters/${vm.matterId}/documents/${vm.docId}`}
                data-component="document-page-return-current"
                className={styles.returnLink}
              >
                Return to current →
              </a>
            </div>
          )}

          <div data-document-page-grid className={styles.grid}>
            <div className={styles.mainColumn}>
              <article className={styles.article}>
                {body ?? (
                  <Text role="prose">
                    <em>
                      No renderer registered for type &quot;{vm.docType}&quot;.
                      The type plugin needs to contribute a renderer via
                      documentRendererExtensionPoint.
                    </em>
                  </Text>
                )}
              </article>

              {vm.isPwn && (
                <WorkspaceCard label="Lifecycle">
                  <div className={styles.cardStack}>
                    <PwnTransitions document={vm.summary} gates={vm.pwnGates} />
                    {vm.pwnGates.length > 0 &&
                      vm.pwnGates.every((g) => !g.allowed) && (
                        <Text role="meta" as="p">
                          <em>
                            Your persona ({vm.personaKind ?? "unknown"}) cannot
                            act on this PWN. Switch to a case manager
                            (drafts/sends) or family member (acknowledges) to
                            perform a transition.
                          </em>
                        </Text>
                      )}
                  </div>
                </WorkspaceCard>
              )}

              {vm.isMeetingNotice && vm.showSendNotice && (
                <WorkspaceCard label="Lifecycle">
                  <form
                    action={sendMeetingNoticeAction}
                    style={{ display: "flex", flexDirection: "column", gap: 10 }}
                  >
                    <input type="hidden" name="matterId" value={vm.matterId} />
                    <input type="hidden" name="documentId" value={vm.docId} />
                    <Text role="meta" as="p">
                      Review the §300.322(b) fields above. Sending advances the
                      notice to "sent" and the linked ARD to notice-pending. The
                      notice locks at send; later changes go through a new
                      amended notice.
                    </Text>
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <Button
                        type="submit"
                        variant="primary"
                        data-act="meeting-notice.send"
                      >
                        Send notice
                      </Button>
                    </div>
                  </form>
                </WorkspaceCard>
              )}

              {signaturePanel}

              {commentRail}
            </div>

            <MetadataColumn>
              <WorkspaceCard label="Versions" count={vm.versions.length}>
                <VersionList
                  matterId={vm.matterId}
                  documentId={vm.docId}
                  versions={vm.versions}
                  liveUpdatedAt={vm.liveUpdatedAt}
                  {...(vm.selectedVersion !== undefined
                    ? { selectedVersionN: vm.selectedVersion.versionN }
                    : {})}
                />
              </WorkspaceCard>

              <WorkspaceCard label="Details">
                <div className={styles.detailsList}>
                  <KeyValueField label="Source" value={vm.sourceLabel} />
                  <KeyValueField
                    label="Last updated"
                    value={<DateTime iso={vm.liveUpdatedAt} format="date" />}
                  />
                </div>
              </WorkspaceCard>

              {vm.author !== undefined && (
                <WorkspaceCard label="Author">
                  <PersonChip
                    party={vm.author}
                    href={`/people/${vm.author.id}`}
                  />
                </WorkspaceCard>
              )}

              {vm.recipients.length > 0 && (
                <WorkspaceCard label="Recipients" count={vm.recipients.length}>
                  <div className={styles.recipientList}>
                    {vm.recipients.map((p: Party) => (
                      <PersonChip key={p.id} party={p} href={`/people/${p.id}`} />
                    ))}
                  </div>
                </WorkspaceCard>
              )}

              {vm.audit.length > 0 && (
                <WorkspaceCard label="Audit trail" count={vm.audit.length}>
                  <ul className={styles.auditList}>
                    {vm.audit.slice(0, 8).map((a) => {
                      const actor =
                        a.actorPartyId !== null && a.actorPartyId !== undefined
                          ? getParty(a.actorPartyId)
                          : undefined;
                      return (
                        <li key={a.recordId} className={styles.auditItem}>
                          <div>
                            <strong className={styles.auditActor}>
                              {actor?.displayName ?? a.actorPartyId ?? "system"}
                            </strong>{" "}
                            <span>{a.summary}</span>
                          </div>
                          <div className={styles.auditFooter}>
                            <DateTime
                              iso={a.at}
                              format="day"
                              color="var(--ui-subtle)"
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </WorkspaceCard>
              )}
            </MetadataColumn>
          </div>
        </div>
      </main>
    </PageShell>
  );
}

interface VersionListProps {
  readonly matterId: string;
  readonly documentId: string;
  readonly versions: readonly DocumentVersion[];
  readonly liveUpdatedAt: string;
  readonly selectedVersionN?: number;
}

function VersionList(props: VersionListProps): ReactNode {
  const sorted = [...props.versions].sort((a, b) => b.versionN - a.versionN);
  const liveSelected = props.selectedVersionN === undefined;
  const liveHref = `/matters/${props.matterId}/documents/${props.documentId}`;
  return (
    <div className={styles.versionList}>
      <VersionRow
        href={liveHref}
        label="Current"
        timestamp={props.liveUpdatedAt}
        selected={liveSelected}
        accent
      />
      {sorted.length === 0 ? (
        <Eyebrow tone="subtle">No historical versions yet</Eyebrow>
      ) : (
        sorted.map((v) => {
          const author = getParty(v.createdByPartyId);
          return (
            <VersionRow
              key={v.id}
              href={`${liveHref}?version=${String(v.versionN)}`}
              label={`v${String(v.versionN)}${v.changeSummary !== null ? ` — ${v.changeSummary}` : ""}`}
              timestamp={v.createdAt}
              byline={author?.displayName ?? v.createdByPartyId}
              selected={props.selectedVersionN === v.versionN}
            />
          );
        })
      )}
    </div>
  );
}

function VersionRow(props: {
  href: string;
  label: string;
  timestamp: string;
  byline?: string;
  selected: boolean;
  accent?: boolean;
}): ReactNode {
  const rowClass = `${styles.versionRow} ${
    props.selected ? styles["versionRow--selected"] : ""
  }`;
  const labelClass = `${styles.versionLabel} ${
    props.accent === true ? styles["versionLabel--accent"] : ""
  }`;
  return (
    <a
      href={props.href}
      data-component="document-page-version-row"
      className={rowClass}
    >
      <span className={labelClass}>{props.label}</span>
      <span className={styles.versionMeta}>
        <DateTime iso={props.timestamp} format="day" color="var(--ui-subtle)" />
        {props.byline !== undefined ? ` · ${props.byline}` : ""}
      </span>
    </a>
  );
}
