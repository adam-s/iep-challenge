// WorkflowDetailView — presentation for the generic workflow commit surface.
// Dumb: renders a (ready) WorkflowDetailVM, no API/policy access
// (component-logic-separation.md). Every affordance's visibility is already
// decided in the VM; this file only renders forms + layout. The breadcrumb
// arrives pre-rendered from the thin page.
import type { ReactNode } from "react";
import {
  Button,
  Eyebrow,
  PageHeader,
  PageShell,
  Text,
  WorkspaceCard,
} from "@plugin/ui";
import { DISABILITY_CATEGORIES } from "@plugin/plugin-eligibility";
import { runWorkflowStepAction } from "./workflowStepActions.js";
import { composeMeetingNoticeAction } from "./meetingNoticeComposerActions.js";
import {
  adoptTransferInAction,
  routeAmendmentToMeetingAction,
} from "./transferInActions.js";
import {
  determineEligibleAction,
  determineNotEligibleAction,
} from "./eligibilityDecisionActions.js";
import {
  determineIsManifestationAction,
  determineNotManifestationAction,
} from "./manifestationDecisionActions.js";
import { WorkflowBody } from "./lifecycle/WorkflowBody.js";
import { WorkflowLifecycleRibbon } from "./lifecycle/WorkflowLifecycleRibbon.js";
import { WorkflowEventTimeline } from "./lifecycle/WorkflowEventTimeline.js";
import { labelForRole } from "./lifecycle/roleLabels.js";
import type {
  WorkflowDetailVM,
  WorkflowStepActionVM,
} from "./workflowDetailViewModel.js";

function humanize(state: string): string {
  return state
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

type ReadyVM = Extract<WorkflowDetailVM, { kind: "ready" }>;

export function WorkflowDetailView({
  vm,
  breadcrumb,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  const { workflow } = vm;
  const returnTo = `/matters/${workflow.matterId}/workflows/${workflow.id}`;
  return (
    <PageShell width="reading">
      <main
        data-component="workflow-detail-page"
        style={{ display: "flex", flexDirection: "column", gap: 20 }}
      >
        <PageHeader
          eyebrow={vm.typeLabel}
          title={vm.summary}
          {...(vm.subtitle !== undefined ? { subtitle: vm.subtitle } : {})}
          breadcrumb={breadcrumb}
        />

        <WorkspaceCard label="Lifecycle">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ padding: "4px 0" }}>
              <WorkflowLifecycleRibbon workflow={workflow} />
            </div>
            {vm.showActionCallout && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: "12px 14px",
                  background: "var(--ui-canvas-soft)",
                  border: "1px solid var(--ui-hairline-soft)",
                  borderRadius: 6,
                }}
              >
                {vm.next !== undefined && (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 4 }}
                  >
                    <Eyebrow tone="subtle" as="span">
                      Next
                    </Eyebrow>
                    <span
                      style={{
                        fontSize: 14,
                        color: "var(--ui-ink)",
                        fontWeight: 500,
                      }}
                    >
                      {vm.next.action}
                    </span>
                    {vm.next.waitingOn !== undefined && (
                      <span style={{ fontSize: 12, color: "var(--ui-muted)" }}>
                        Waiting on: {labelForRole(vm.next.waitingOn)}
                      </span>
                    )}
                  </div>
                )}
                {vm.allowedStepActions.length > 0 && (
                  <WorkflowActionBar
                    actions={vm.allowedStepActions}
                    workflowId={workflow.id}
                    returnTo={returnTo}
                  />
                )}
                {vm.composeNotice !== undefined && (
                  <form action={composeMeetingNoticeAction}>
                    <input type="hidden" name="workflowId" value={workflow.id} />
                    <Button
                      type="submit"
                      variant={vm.composeNotice.variant}
                      data-act="meeting-notice.create"
                    >
                      {vm.composeNotice.label}
                    </Button>
                  </form>
                )}
                {vm.adoptTransferIn !== undefined && (
                  <form action={adoptTransferInAction}>
                    <input type="hidden" name="workflowId" value={workflow.id} />
                    <input
                      type="hidden"
                      name="matterId"
                      value={workflow.matterId}
                    />
                    <input
                      type="hidden"
                      name="priorDistrict"
                      value={vm.adoptTransferIn.priorDistrict}
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      data-act="iep-meeting.adoptAsTransferred"
                    >
                      Adopt prior IEP
                    </Button>
                  </form>
                )}
                {vm.canRouteAmendmentToMeeting && (
                  <form action={routeAmendmentToMeetingAction}>
                    <input type="hidden" name="workflowId" value={workflow.id} />
                    <input
                      type="hidden"
                      name="matterId"
                      value={workflow.matterId}
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      data-act="amendment.routeToMeeting"
                    >
                      Route to a meeting
                    </Button>
                  </form>
                )}
                {(vm.canDetermineEligible || vm.canDetermineNotEligible) && (
                  <EligibilityDecisionForm
                    workflowId={workflow.id}
                    matterId={workflow.matterId}
                    canDetermineEligible={vm.canDetermineEligible}
                    canDetermineNotEligible={vm.canDetermineNotEligible}
                  />
                )}
                {(vm.canDetermineIsManifestation ||
                  vm.canDetermineNotManifestation) && (
                  <ManifestationDecisionForm
                    workflowId={workflow.id}
                    matterId={workflow.matterId}
                    canDetermineIsManifestation={vm.canDetermineIsManifestation}
                    canDetermineNotManifestation={
                      vm.canDetermineNotManifestation
                    }
                  />
                )}
              </div>
            )}
          </div>
        </WorkspaceCard>

        <WorkspaceCard label="What's being decided">
          <WorkflowBody workflow={workflow} partyNames={vm.partyNames} />
        </WorkspaceCard>

        <WorkspaceCard label="Timeline">
          <WorkflowEventTimeline workflow={workflow} />
        </WorkspaceCard>

        <WorkspaceCard label="Details">
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "180px 1fr",
              gap: "10px 16px",
              margin: 0,
            }}
          >
            <Term label="State" />
            <Detail>
              <span
                style={{
                  fontFamily: "var(--ui-font-mono)",
                  fontSize: 12,
                  color: vm.isClosed
                    ? "var(--ui-ink-soft)"
                    : "var(--ui-accent-strong)",
                }}
              >
                {humanize(workflow.state)}
              </span>
            </Detail>
            <Term label="Opened" />
            <Detail>
              <span style={{ fontFamily: "var(--ui-font-mono)", fontSize: 12 }}>
                {workflow.createdAt.slice(0, 10)}
              </span>
            </Detail>
            <Term label="Last updated" />
            <Detail>
              <span style={{ fontFamily: "var(--ui-font-mono)", fontSize: 12 }}>
                {workflow.updatedAt.slice(0, 10)}
              </span>
            </Detail>
            {workflow.scheduledAt !== undefined && (
              <>
                <Term label="Scheduled for" />
                <Detail>
                  <span
                    style={{ fontFamily: "var(--ui-font-mono)", fontSize: 12 }}
                  >
                    {workflow.scheduledAt.slice(0, 10)}
                  </span>
                </Detail>
              </>
            )}
            <Term label="Machine" />
            <Detail>
              <span
                style={{
                  fontFamily: "var(--ui-font-mono)",
                  fontSize: 12,
                  color: "var(--ui-subtle)",
                }}
              >
                {workflow.machineId}
              </span>
            </Detail>
          </dl>
        </WorkspaceCard>
      </main>
    </PageShell>
  );
}

function EligibilityDecisionForm({
  workflowId,
  matterId,
  canDetermineEligible,
  canDetermineNotEligible,
}: {
  readonly workflowId: string;
  readonly matterId: string;
  readonly canDetermineEligible: boolean;
  readonly canDetermineNotEligible: boolean;
}): ReactNode {
  // One form, two submit buttons. Each button's `formAction` overrides the
  // form's default so we route to the right server action without duplicating
  // hidden inputs. The category select only matters for the Eligible path.
  return (
    <form
      action={determineEligibleAction}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        marginTop: 6,
      }}
    >
      <input type="hidden" name="workflowId" value={workflowId} />
      <input type="hidden" name="matterId" value={matterId} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "180px 1fr",
          gap: "10px 12px",
          alignItems: "start",
        }}
      >
        <label
          htmlFor="eligibility-category"
          style={{ fontSize: 13, color: "var(--ui-ink-soft)", paddingTop: 6 }}
        >
          §300.8 category
        </label>
        <select
          id="eligibility-category"
          name="category"
          data-component="eligibility-decision-category"
          defaultValue=""
          required={canDetermineEligible}
          style={{
            padding: "8px 10px",
            border: "1px solid var(--ui-hairline)",
            borderRadius: 6,
            background: "var(--ui-surface)",
            fontSize: 14,
          }}
        >
          <option value="" disabled>
            Select a disability category…
          </option>
          {DISABILITY_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat
                .split("_")
                .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
                .join(" ")}
            </option>
          ))}
        </select>
        <label
          htmlFor="eligibility-basis"
          style={{ fontSize: 13, color: "var(--ui-ink-soft)", paddingTop: 6 }}
        >
          Written basis
        </label>
        <textarea
          id="eligibility-basis"
          name="basis"
          data-component="eligibility-decision-basis"
          rows={4}
          required
          placeholder="Cite the data, observations, and assessments supporting the determination."
          style={{
            padding: "10px 12px",
            border: "1px solid var(--ui-hairline)",
            borderRadius: 6,
            background: "var(--ui-surface)",
            fontFamily: "var(--ui-font-sans)",
            fontSize: 14,
            resize: "vertical",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          gap: 8,
          justifyContent: "flex-end",
          flexWrap: "wrap",
        }}
      >
        {canDetermineNotEligible && (
          <Button
            type="submit"
            variant="secondary"
            formAction={determineNotEligibleAction}
            data-act="eligibility.determineNotEligible"
          >
            Determine not eligible
          </Button>
        )}
        {canDetermineEligible && (
          <Button
            type="submit"
            variant="primary"
            data-act="eligibility.determineEligible"
          >
            Determine eligible
          </Button>
        )}
      </div>
    </form>
  );
}

function ManifestationDecisionForm({
  workflowId,
  matterId,
  canDetermineIsManifestation,
  canDetermineNotManifestation,
}: {
  readonly workflowId: string;
  readonly matterId: string;
  readonly canDetermineIsManifestation: boolean;
  readonly canDetermineNotManifestation: boolean;
}): ReactNode {
  // §300.530(e)(1) — two prongs the team must reach a written determination
  // on. Both decision paths share the same form so the basis text doesn't get
  // lost when the team flips decision. "Not a manifestation" ignores the prong
  // booleans; "Is a manifestation" requires both prongs answered.
  return (
    <form
      action={determineIsManifestationAction}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 14,
        marginTop: 6,
      }}
    >
      <input type="hidden" name="workflowId" value={workflowId} />
      <input type="hidden" name="matterId" value={matterId} />
      <fieldset
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          border: "1px solid var(--ui-hairline-soft)",
          borderRadius: 6,
          padding: "12px 14px",
        }}
      >
        <legend>
          <Eyebrow tone="muted" as="span">
            Prong 1 · Relatedness
          </Eyebrow>
        </legend>
        <Text role="meta" as="span">
          Was the conduct caused by — or did it have a direct and substantial
          relationship to — the child's disability?
        </Text>
        <div style={{ display: "flex", gap: 16 }}>
          <label style={{ fontSize: 14, display: "flex", gap: 6 }}>
            <input
              type="radio"
              name="relatednessIsManifestation"
              value="yes"
              required={canDetermineIsManifestation}
            />
            Yes
          </label>
          <label style={{ fontSize: 14, display: "flex", gap: 6 }}>
            <input
              type="radio"
              name="relatednessIsManifestation"
              value="no"
              required={canDetermineIsManifestation}
            />
            No
          </label>
        </div>
        <textarea
          name="relatednessBasis"
          data-component="manifestation-decision-relatedness-basis"
          rows={3}
          required
          placeholder="Cite the data + reasoning supporting the relatedness determination."
          style={{
            padding: "10px 12px",
            border: "1px solid var(--ui-hairline)",
            borderRadius: 6,
            background: "var(--ui-surface)",
            fontFamily: "var(--ui-font-sans)",
            fontSize: 14,
            resize: "vertical",
          }}
        />
      </fieldset>
      <fieldset
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          border: "1px solid var(--ui-hairline-soft)",
          borderRadius: 6,
          padding: "12px 14px",
        }}
      >
        <legend>
          <Eyebrow tone="muted" as="span">
            Prong 2 · Implementation
          </Eyebrow>
        </legend>
        <Text role="meta" as="span">
          Was the conduct the direct result of the LEA's failure to implement
          the IEP?
        </Text>
        <div style={{ display: "flex", gap: 16 }}>
          <label style={{ fontSize: 14, display: "flex", gap: 6 }}>
            <input
              type="radio"
              name="implementationFailureCausedIt"
              value="yes"
              required={canDetermineIsManifestation}
            />
            Yes
          </label>
          <label style={{ fontSize: 14, display: "flex", gap: 6 }}>
            <input
              type="radio"
              name="implementationFailureCausedIt"
              value="no"
              required={canDetermineIsManifestation}
            />
            No
          </label>
        </div>
        <textarea
          name="implementationBasis"
          data-component="manifestation-decision-implementation-basis"
          rows={3}
          required
          placeholder="Cite the data + reasoning supporting the implementation determination."
          style={{
            padding: "10px 12px",
            border: "1px solid var(--ui-hairline)",
            borderRadius: 6,
            background: "var(--ui-surface)",
            fontFamily: "var(--ui-font-sans)",
            fontSize: 14,
            resize: "vertical",
          }}
        />
      </fieldset>
      <div
        style={{
          display: "flex",
          gap: 8,
          justifyContent: "flex-end",
          flexWrap: "wrap",
        }}
      >
        {canDetermineNotManifestation && (
          <Button
            type="submit"
            variant="secondary"
            formAction={determineNotManifestationAction}
            data-act="manifestation.determineNotManifestation"
          >
            Not a manifestation
          </Button>
        )}
        {canDetermineIsManifestation && (
          <Button
            type="submit"
            variant="primary"
            data-act="manifestation.determineIsManifestation"
          >
            Is a manifestation
          </Button>
        )}
      </div>
    </form>
  );
}

function WorkflowActionBar({
  actions,
  workflowId,
  returnTo,
}: {
  readonly actions: readonly WorkflowStepActionVM[];
  readonly workflowId: string;
  readonly returnTo: string;
}): ReactNode {
  if (actions.length === 0) return null;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {actions.map((a, idx) => (
        <form key={a.qualifiedName} action={runWorkflowStepAction}>
          <input type="hidden" name="qualifiedName" value={a.qualifiedName} />
          <input type="hidden" name="workflowId" value={workflowId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <Button
            type="submit"
            variant={idx === 0 ? "primary" : "secondary"}
            data-act={a.qualifiedName}
          >
            {a.label}
          </Button>
        </form>
      ))}
    </div>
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
