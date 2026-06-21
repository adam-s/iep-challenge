// WorkflowBody — type-specific body renderer for the workflow
// detail page. Replaces the generic "Recorded" KV dump with a
// typed view that reads naturally for the persona looking at it.
//
// Pure render — pulls from workflow.metadata. To add a new
// workflow type, add a case below.

import type { ReactNode } from "react";
import { KeyValueField, Text } from "@plugin/ui";
import type { Workflow } from "@plugin/workflow";
import { labelForRole } from "./roleLabels.js";

export interface WorkflowBodyProps {
  readonly workflow: Workflow;
  // personId → display name, resolved by the page from the directory
  // so the recorded-participant list never shows raw party slugs.
  readonly partyNames?: Readonly<Record<string, string>> | undefined;
}

function meta(w: Workflow): Readonly<Record<string, unknown>> {
  return w.metadata as Readonly<Record<string, unknown>>;
}

function shortDate(iso: string | undefined): string | undefined {
  if (iso === undefined) return undefined;
  return iso.length >= 10 ? iso.slice(0, 10) : iso;
}

function readString(
  m: Readonly<Record<string, unknown>>,
  k: string,
): string | undefined {
  const v = m[k];
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function readBool(
  m: Readonly<Record<string, unknown>>,
  k: string,
): boolean | undefined {
  const v = m[k];
  return typeof v === "boolean" ? v : undefined;
}

export function WorkflowBody(props: WorkflowBodyProps): ReactNode {
  switch (props.workflow.type) {
    case "consent":
      return <ConsentBody workflow={props.workflow} />;
    case "amendment":
      return <AmendmentBody workflow={props.workflow} />;
    case "evaluation":
      return <EvaluationBody workflow={props.workflow} />;
    case "eligibility":
      return <EligibilityBody workflow={props.workflow} />;
    case "manifestation":
      return <ManifestationBody workflow={props.workflow} />;
    case "ard":
    case "annual_review":
    case "reevaluation":
      return (
        <ArdBody workflow={props.workflow} partyNames={props.partyNames} />
      );
    case "transfer_in":
      return <TransferInBody workflow={props.workflow} />;
    default:
      return null;
  }
}

const PURPOSE_LABEL: Readonly<Record<string, string>> = {
  initial_evaluation: "Initial evaluation",
  reevaluation: "Reevaluation",
  initial_placement: "Initial placement",
  release_of_records: "Release of records",
  other: "Other",
};

function ConsentBody({ workflow }: { readonly workflow: Workflow }): ReactNode {
  const m = meta(workflow);
  const purpose = readString(m, "purpose") ?? "other";
  const summary = readString(m, "summary");
  const sentAt = shortDate(readString(m, "sentAt"));
  const grantedAt = shortDate(readString(m, "grantedAt"));
  const refusedAt = shortDate(readString(m, "refusedAt"));
  const revokedAt = shortDate(readString(m, "revokedAt"));
  return (
    <div data-component="workflow-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <KeyValueField label="Consent for" value={PURPOSE_LABEL[purpose] ?? purpose} />
      {summary !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            What you're consenting to
          </Text>
          <Text role="prose">{summary}</Text>
        </div>
      )}
      {sentAt !== undefined && (
        <KeyValueField label="Sent" value={sentAt} mono />
      )}
      {grantedAt !== undefined && (
        <KeyValueField label="Granted" value={grantedAt} mono />
      )}
      {refusedAt !== undefined && (
        <KeyValueField label="Refused" value={refusedAt} mono />
      )}
      {revokedAt !== undefined && (
        <KeyValueField label="Revoked" value={revokedAt} mono labelTone="warn" />
      )}
    </div>
  );
}

function AmendmentBody({
  workflow,
}: {
  readonly workflow: Workflow;
}): ReactNode {
  const m = meta(workflow);
  const initiator = readString(m, "initiator");
  const summary = readString(m, "summary");
  const respondedAt = shortDate(readString(m, "respondedAt"));
  const consentedAt = shortDate(readString(m, "consentedAt"));
  const routedAt = shortDate(readString(m, "routedAt"));
  const responseNote = readString(m, "responseNote");
  return (
    <div data-component="workflow-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {initiator !== undefined && (
        <KeyValueField
          label="Filed by"
          value={initiator === "parent" ? "Family" : initiator === "district" ? "District" : "Student"}
        />
      )}
      {summary !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Proposed change
          </Text>
          <Text role="prose">{summary}</Text>
        </div>
      )}
      {respondedAt !== undefined && (
        <KeyValueField label="Acknowledged" value={respondedAt} mono />
      )}
      {consentedAt !== undefined && (
        <KeyValueField label="Consented" value={consentedAt} mono />
      )}
      {routedAt !== undefined && (
        <KeyValueField label="Routed to meeting" value={routedAt} mono />
      )}
      {responseNote !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Response note
          </Text>
          <Text role="prose">{responseNote}</Text>
        </div>
      )}
    </div>
  );
}

function EvaluationBody({
  workflow,
}: {
  readonly workflow: Workflow;
}): ReactNode {
  const m = meta(workflow);
  const kind = readString(m, "kind");
  const summary = readString(m, "summary");
  const reedNote = readString(m, "reedNote");
  const reportSummary = readString(m, "reportSummary");
  return (
    <div data-component="workflow-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {kind !== undefined && (
        <KeyValueField
          label="Kind"
          value={kind === "initial" ? "Initial evaluation" : "Reevaluation"}
        />
      )}
      {summary !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Reason for evaluation
          </Text>
          <Text role="prose">{summary}</Text>
        </div>
      )}
      {reedNote !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            REED outcome
          </Text>
          <Text role="prose">{reedNote}</Text>
        </div>
      )}
      {reportSummary !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Report summary
          </Text>
          <Text role="prose">{reportSummary}</Text>
        </div>
      )}
    </div>
  );
}

const CATEGORY_LABEL: Readonly<Record<string, string>> = {
  autism: "Autism",
  deaf_blindness: "Deaf-blindness",
  deafness: "Deafness",
  emotional_disturbance: "Emotional disturbance",
  hearing_impairment: "Hearing impairment",
  intellectual_disability: "Intellectual disability",
  multiple_disabilities: "Multiple disabilities",
  orthopedic_impairment: "Orthopedic impairment",
  other_health_impairment: "Other health impairment (OHI)",
  specific_learning_disability: "Specific learning disability (SLD)",
  speech_or_language_impairment: "Speech or language impairment",
  traumatic_brain_injury: "Traumatic brain injury",
  visual_impairment: "Visual impairment",
  developmental_delay: "Developmental delay",
};

function EligibilityBody({
  workflow,
}: {
  readonly workflow: Workflow;
}): ReactNode {
  const m = meta(workflow);
  const category = readString(m, "category");
  const basis = readString(m, "basis");
  return (
    <div data-component="workflow-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {category !== undefined && (
        <KeyValueField
          label="Disability category (§300.8)"
          value={CATEGORY_LABEL[category] ?? category}
        />
      )}
      {basis !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Basis for determination
          </Text>
          <Text role="prose">{basis}</Text>
        </div>
      )}
    </div>
  );
}

function ManifestationBody({
  workflow,
}: {
  readonly workflow: Workflow;
}): ReactNode {
  const m = meta(workflow);
  const disciplineKind = readString(m, "disciplineKind");
  const incidentDate = shortDate(readString(m, "incidentDate"));
  const summary = readString(m, "summary");
  const relatednessIsManifestation = readBool(
    m,
    "relatednessIsManifestation",
  );
  const implementationFailureCausedIt = readBool(
    m,
    "implementationFailureCausedIt",
  );
  const relatednessBasis = readString(m, "relatednessBasis");
  const implementationBasis = readString(m, "implementationBasis");
  return (
    <div data-component="workflow-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {disciplineKind !== undefined && (
        <KeyValueField
          label="Discipline kind"
          value={disciplineKind.replace(/_/g, " ")}
        />
      )}
      {incidentDate !== undefined && (
        <KeyValueField label="Incident date" value={incidentDate} mono />
      )}
      {summary !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Incident summary
          </Text>
          <Text role="prose">{summary}</Text>
        </div>
      )}
      {(relatednessIsManifestation !== undefined ||
        relatednessBasis !== undefined) && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            (i) Conduct related to the disability?
          </Text>
          {relatednessIsManifestation !== undefined && (
            <Text role="body-row" as="span">
              {relatednessIsManifestation ? "YES" : "NO"}
            </Text>
          )}
          {relatednessBasis !== undefined && (
            <Text role="prose">{relatednessBasis}</Text>
          )}
        </div>
      )}
      {(implementationFailureCausedIt !== undefined ||
        implementationBasis !== undefined) && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            (ii) Direct result of LEA failure to implement the IEP?
          </Text>
          {implementationFailureCausedIt !== undefined && (
            <Text role="body-row" as="span">
              {implementationFailureCausedIt ? "YES" : "NO"}
            </Text>
          )}
          {implementationBasis !== undefined && (
            <Text role="prose">{implementationBasis}</Text>
          )}
        </div>
      )}
    </div>
  );
}

function ArdBody({
  workflow,
  partyNames,
}: {
  readonly workflow: Workflow;
  readonly partyNames?: Readonly<Record<string, string>> | undefined;
}): ReactNode {
  const m = meta(workflow);
  const summary = readString(m, "summary");
  return (
    <div data-component="workflow-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {summary !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Meeting focus
          </Text>
          <Text role="prose">{summary}</Text>
        </div>
      )}
      {workflow.scheduledAt !== undefined && (
        <KeyValueField
          label="Scheduled for"
          value={shortDate(workflow.scheduledAt) ?? ""}
          mono
        />
      )}
      {workflow.noticeSentAt !== undefined && (
        <KeyValueField
          label="Notice sent"
          value={shortDate(workflow.noticeSentAt) ?? ""}
          mono
        />
      )}
      {workflow.heldAt !== undefined && (
        <KeyValueField
          label="Held"
          value={shortDate(workflow.heldAt) ?? ""}
          mono
        />
      )}
      {workflow.finalizedAt !== undefined && (
        <KeyValueField
          label="Finalized"
          value={shortDate(workflow.finalizedAt) ?? ""}
          mono
        />
      )}
      {workflow.requiredRoles.length > 0 && (
        <KeyValueField
          label="Required roles"
          value={workflow.requiredRoles.map(labelForRole).join(", ")}
        />
      )}
      {workflow.participants.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Recorded participants
          </Text>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {workflow.participants.map((p) => (
              <li key={p.personId}>
                <Text role="body-row" as="span">
                  {partyNames?.[p.personId] ?? p.personId} ·{" "}
                  {labelForRole(p.requiredRole)}
                  {p.attendedAt !== undefined ? " · attended" : ""}
                  {p.signatureAt !== undefined ? " · signed" : ""}
                </Text>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TransferInBody({
  workflow,
}: {
  readonly workflow: Workflow;
}): ReactNode {
  const m = meta(workflow);
  const summary = readString(m, "summary");
  const stopgapEndsAt = shortDate(readString(m, "stopgapEndsAt"));
  return (
    <div data-component="workflow-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {summary !== undefined && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Text role="meta" as="span">
            Transfer details
          </Text>
          <Text role="prose">{summary}</Text>
        </div>
      )}
      {stopgapEndsAt !== undefined && (
        <KeyValueField
          label="Stopgap ends"
          value={stopgapEndsAt}
          mono
          labelTone="warn"
        />
      )}
    </div>
  );
}

