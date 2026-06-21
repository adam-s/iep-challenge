// Matter overview — post-rebuild minimum.
//
// The IEP state-chart UI (signatures card, amendment cards, lifecycle
// timeline, staff-action buttons) was deleted in Phase 3 along with
// the broken state-machine binding. Phase 7 rebuilds these surfaces
// on top of @plugin/workflow's machine-state column. Until then this
// overview shows the workflow-independent pieces only.

import type { ReactNode } from "react";
import type { Document as ApiDocument } from "@plugin/document";
import {
  formatStopgapBanner,
} from "@plugin/plugin-iep";
import type { Party } from "@plugin/plugin-directory";
import {
  KeyValueField,
  PersonChip,
  StateTimeline,
  Text,
  WorkspaceCard,
  type EyebrowTone,
} from "@plugin/ui";
import type { Workflow } from "@plugin/workflow";
import type {
  DocumentSummary,
  ImportantDate,
  MatterIdentity,
  MatterTransferIn,
} from "../mockData.js";
import { buildMatterStateTree } from "../lifecycle/buildMatterStateTree.js";
import { YourNextAction } from "./YourNextAction.js";
import styles from "./MatterOverview.module.css";

interface MatterOverviewProps {
  readonly matter: MatterIdentity;
  readonly summary: string;
  readonly importantDates: readonly ImportantDate[];
  readonly documents: readonly DocumentSummary[];
  readonly parties: readonly Party[];
  readonly workflows: readonly Workflow[];
  readonly currentIepDocument?: ApiDocument;
  readonly viewerKind?: string | null;
  // True when the student has no parent/guardian edge yet. Surfaced to
  // staff as a prompt — consent + signatures stall without a family.
  readonly needsGuardian?: boolean;
}

export function MatterOverview(props: MatterOverviewProps): ReactNode {
  const parties = props.parties;
  const isBlank =
    props.documents.length === 0 &&
    props.summary.trim().length === 0 &&
    props.importantDates.length === 0;

  const transferIn = props.matter.transferIn;

  // §9 Step 5 — matter-wide state tree. Every active workflow on the
  // matter contributes a top-level branch ordered by federal
  // precedence; closed workflows collapse into a single bottom row.
  const heroDeps = {
    viewer:
      (props.viewerKind ?? "") !== ""
        ? { kind: props.viewerKind as string, id: "viewer" }
        : null,
  };
  const heroNodes =
    props.workflows.length > 0
      ? buildMatterStateTree(props.workflows, heroDeps)
      : undefined;
  // The header "Open →" still points at the highest-precedence active
  // workflow so a single click leads somewhere useful.
  const heroOpenWorkflow = pickHeroArd(props.workflows) ?? props.workflows[0];

  const peopleCard = (
    <WorkspaceCard label="People & parties" count={parties.length}>
      <div className={styles.partyList}>
        {parties.map((party) => (
          <PersonChip
            key={party.id}
            party={party}
            href={`/people/${party.id}`}
          />
        ))}
      </div>
    </WorkspaceCard>
  );

  return (
    <div data-component="matter-overview" className={styles.root}>
      <YourNextAction
        workflows={props.workflows}
        viewerKind={props.viewerKind ?? null}
      />

      {props.needsGuardian === true &&
        props.viewerKind !== "family" &&
        props.viewerKind !== "student" && (
          <WorkspaceCard label="No parent or guardian on file">
            <div
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <Text role="prose" as="p">
                {props.matter.title} has no parent or guardian linked yet.
                Consent and signature steps wait on the family — add or
                assign one so the IEP process can move.
              </Text>
              <a
                href={`/people/new?matterId=${props.matter.id}&intent=family`}
                className={styles.heroOpen}
                data-act="directory.guardian.openComposer"
              >
                Add or assign a guardian →
              </a>
            </div>
          </WorkspaceCard>
        )}

      {heroNodes !== undefined && heroNodes.length > 0 && (
        <WorkspaceCard
          label="Where this case is"
          action={
            heroOpenWorkflow !== undefined ? (
              <a
                href={`/matters/${props.matter.id}/workflows/${heroOpenWorkflow.id}`}
                className={styles.heroOpen}
                data-component="matter-overview-hero-open"
              >
                Open →
              </a>
            ) : null
          }
        >
          <StateTimeline nodes={heroNodes} />
        </WorkspaceCard>
      )}

      {transferIn !== undefined
        ? renderTransferInCard(
            transferIn,
            props.matter.title,
            props.matter.id,
            props.viewerKind ?? null,
            parties,
            props.workflows.find((w) => w.type === "transfer_in"),
          )
        : isBlank
          ? renderBlankCard(
              props.matter.title,
              props.viewerKind ?? null,
              parties,
              props.matter.id,
            )
          : (
              <WorkspaceCard label="Matter summary">
                <Text role="prose">{props.summary}</Text>
              </WorkspaceCard>
            )}

      {props.importantDates.length > 0 ? (
        <div data-matter-overview-grid className={styles.grid}>
          <div className={styles.column}>{peopleCard}</div>
          <div className={styles.column}>
            <WorkspaceCard
              label="Important dates"
              count={props.importantDates.length}
            >
              <div className={styles.dateList}>
                {props.importantDates.map((d) => (
                  <KeyValueField
                    key={d.label}
                    label={d.label}
                    value={d.date}
                    mono
                    labelTone={dateToneToEyebrow(d.tone)}
                  />
                ))}
              </div>
            </WorkspaceCard>
          </div>
        </div>
      ) : (
        peopleCard
      )}
    </div>
  );
}

function renderTransferInCard(
  transferIn: MatterTransferIn,
  title: string,
  matterId: string,
  viewerKind: string | null,
  parties: readonly Party[],
  transferInWorkflow: Workflow | undefined,
): ReactNode {
  const banner = formatStopgapBanner(transferIn.stopgapEndsAt);
  if (viewerKind === "family" || viewerKind === "student") {
    const caseManager = parties.find((p) => p.kind === "case_manager");
    return (
      <WorkspaceCard label="Transfer-in — comparable services in effect">
        <div className={styles.nextSteps}>
          <Text role="prose" as="p">
            {`${title} arrived from ${transferIn.priorDistrict} with an IEP signed on ${transferIn.priorIepDate}. Until ${transferIn.stopgapEndsAt} we are providing services comparable to that IEP. `}
            {caseManager !== undefined
              ? `${caseManager.displayName} is your case manager and will contact you to decide whether to adopt the prior IEP or convene the team to write a new one.`
              : "A case manager will contact you to decide whether to adopt the prior IEP or convene the team to write a new one."}
          </Text>
          <Text role="meta" as="p">
            {banner}
          </Text>
        </div>
      </WorkspaceCard>
    );
  }
  // Staff land here mid-stopgap and need ONE obvious next step: the
  // §300.323(e) decision (adopt the prior IEP, or convene the team).
  // That decision — with the prior-district body and the one-click
  // commit — lives on the transfer-in workflow surface; link straight
  // to it rather than describing it. The decision is still `proposed`
  // only while the workflow hasn't been driven; once adopted/convened
  // the "Where this case is" card carries the live state.
  const decisionPending =
    transferInWorkflow !== undefined &&
    transferInWorkflow.state === "proposed";
  return (
    <WorkspaceCard label="Transfer-in — 30-day stopgap">
      <div className={styles.nextSteps}>
        <Text role="prose" as="p">
          {`${title} transferred from ${transferIn.priorDistrict}. Prior IEP dated ${transferIn.priorIepDate}; received ${transferIn.receivedAt}.`}
        </Text>
        <Text role="meta" as="p">
          {banner}
        </Text>
        <ul className={styles.nextStepList}>
          {decisionPending && (
            <li>
              <a
                href={`/matters/${matterId}/workflows/${transferInWorkflow.id}`}
                className={styles.nextStepLink}
                data-component="matter-overview-transfer-decision"
              >
                Decide: adopt the prior IEP or convene the team →
              </a>
            </li>
          )}
          <li>
            <a
              href={`/people/new?intent=family&matterId=${encodeURIComponent(matterId)}`}
              className={styles.nextStepLink}
              data-component="matter-overview-add-guardian"
            >
              Add another guardian or contact →
            </a>
          </li>
        </ul>
      </div>
    </WorkspaceCard>
  );
}

function renderBlankCard(
  title: string,
  viewerKind: string | null,
  parties: readonly Party[],
  matterId: string,
): ReactNode {
  const caseManager = parties.find((p) => p.kind === "case_manager");
  if (viewerKind === "family" || viewerKind === "student") {
    return (
      <WorkspaceCard label="Welcome">
        <div className={styles.nextSteps}>
          <Text role="prose" as="p">
            {caseManager !== undefined
              ? `${caseManager.displayName} is your case manager. ${title}'s plan will appear here as soon as the school shares it.`
              : `${title}'s plan will appear here as soon as the school shares it.`}
          </Text>
          <Text role="meta" as="p">
            We'll let you know when there's something to read or sign.
          </Text>
        </div>
      </WorkspaceCard>
    );
  }
  return (
    <WorkspaceCard label="What's next">
      <div className={styles.nextSteps}>
        <Text role="prose" as="p">
          {parties.length > 0
            ? `${title} is set up. Pick the next step.`
            : `${title} is set up.`}
        </Text>
        <ul className={styles.nextStepList}>
          <li>
            <a
              href={`/people/new?intent=family&matterId=${encodeURIComponent(matterId)}`}
              className={styles.nextStepLink}
              data-component="matter-overview-add-guardian"
            >
              Add another guardian or contact →
            </a>
          </li>
          <li>
            <a
              href={`/people/new?intent=staff&matterId=${encodeURIComponent(matterId)}`}
              className={styles.nextStepLink}
              data-component="matter-overview-add-team-member"
            >
              Add a team member (case manager, teacher, evaluator) →
            </a>
          </li>
          <li>
            <Text role="meta" as="span">
              Start an evaluation referral — coming soon
            </Text>
          </li>
        </ul>
      </div>
    </WorkspaceCard>
  );
}

const ARD_TYPES: ReadonlySet<string> = new Set(["ard", "transfer_in"]);
const ARD_FINAL_STATES: ReadonlySet<string> = new Set([
  "active",
  "superseded",
  "forced_implementation",
]);

function pickHeroArd(workflows: readonly Workflow[]): Workflow | undefined {
  // Most-recently-updated active ARD (or transfer-in, which is also
  // an ARD-shaped workflow). Falls back to the most-recent terminal
  // ARD when nothing's active so the chart still shows lifecycle
  // context.
  const ards = workflows.filter((w) => ARD_TYPES.has(w.type));
  const active = ards.filter((w) => !ARD_FINAL_STATES.has(w.state));
  const pool = active.length > 0 ? active : ards;
  if (pool.length === 0) return undefined;
  return [...pool].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
}

function dateToneToEyebrow(tone: ImportantDate["tone"]): EyebrowTone {
  switch (tone) {
    case "warn":
      return "warn";
    case "info":
      return "info";
    case "muted":
    default:
      return "muted";
  }
}
