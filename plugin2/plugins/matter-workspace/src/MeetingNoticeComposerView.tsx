// MeetingNoticeComposerView — presentation for the meeting-notice composer.
// Dumb: renders a (ready) MeetingNoticeComposerVM, no API access
// (component-logic-separation.md). The §300.322(b) field labels + prompts are
// presentation and live here; the breadcrumb arrives pre-rendered from the
// thin page.
import type { ReactNode } from "react";
import { Button, PageHeader, PageShell, Text, WorkspaceCard } from "@plugin/ui";
import {
  MEETING_NOTICE_KEYS,
  type MeetingNoticeFieldKey,
} from "@plugin/plugin-meeting-notice";
import { saveMeetingNoticeBodyAction } from "./meetingNoticeComposerActions.js";
import type { MeetingNoticeComposerVM } from "./meetingNoticeComposerViewModel.js";

const FIELD_PROMPTS: Record<MeetingNoticeFieldKey, string> = {
  purpose:
    "Why we're meeting — annual review, transition planning, eligibility, etc.",
  dateTime: "Date + time of the meeting (e.g. May 20, 2025 at 3:30 PM).",
  location:
    "Where the meeting will be held; include video / phone fallback if offered.",
  requiredAttendees: "Who the district expects to be there — names + roles.",
  alternativeMeans:
    "How the parent can join if they can't attend in person; how to reschedule.",
  parentRights:
    "Right to bring others, interpretation services, procedural-safeguards copy.",
  parentRequestedItems:
    "Anything the parent asked us to put on the agenda before sending the notice.",
  stateAssessmentNotice:
    "Advance notice of state-assessment participation decisions coming up.",
};

const FIELD_LABELS: Record<MeetingNoticeFieldKey, string> = {
  purpose: "Purpose",
  dateTime: "When",
  location: "Where",
  requiredAttendees: "Required attendees",
  alternativeMeans: "Alternative means / reschedule",
  parentRights: "Parent rights",
  parentRequestedItems: "Parent-requested agenda items",
  stateAssessmentNotice: "State assessment notice (optional)",
};

type ReadyVM = Extract<MeetingNoticeComposerVM, { kind: "ready" }>;

export function MeetingNoticeComposerView({
  vm,
  breadcrumb,
}: {
  readonly vm: ReadyVM;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  return (
    <PageShell>
      <main
        data-component="meeting-notice-composer-page"
        style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}
      >
        <PageHeader
          eyebrow="Meeting Notice"
          title={vm.docTitle}
          subtitle="Compose the §300.322(b) notice — all seven elements"
          breadcrumb={breadcrumb}
        />
        <div style={{ padding: "24px 24px 32px" }}>
          <form
            action={saveMeetingNoticeBodyAction}
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
          >
            <input type="hidden" name="matterId" value={vm.matterId} />
            <input type="hidden" name="documentId" value={vm.docId} />
            {MEETING_NOTICE_KEYS.map((key) => (
              <WorkspaceCard key={key} label={FIELD_LABELS[key]}>
                <ProseField
                  name={key}
                  label={FIELD_PROMPTS[key]}
                  defaultValue={vm.fieldValues[key]}
                />
              </WorkspaceCard>
            ))}
            <Text role="meta">
              Send-on-the-body affordance lands in the next slice — for now this
              composer just saves draft edits. Use the workflow action bar to
              send once it's wired through the composer.
            </Text>
            <div
              style={{
                display: "flex",
                gap: 8,
                justifyContent: "flex-end",
                paddingTop: 8,
              }}
            >
              <a
                href={`/matters/${vm.matterId}/documents/${vm.docId}`}
                data-component="meeting-notice-composer-cancel"
                style={{ alignSelf: "center" }}
              >
                <Button type="button" variant="secondary">
                  Cancel
                </Button>
              </a>
              <Button
                type="submit"
                variant="primary"
                data-act="meeting-notice.updateBody"
              >
                Save notice
              </Button>
            </div>
          </form>
        </div>
      </main>
    </PageShell>
  );
}

function ProseField({
  name,
  label,
  defaultValue,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultValue: string;
}): ReactNode {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <Text role="meta" as="span">
        {label}
      </Text>
      <textarea
        name={name}
        data-component="meeting-notice-composer-field"
        defaultValue={defaultValue}
        rows={4}
        style={{
          width: "100%",
          padding: "8px 12px",
          border: "1px solid var(--ui-hairline)",
          borderRadius: 6,
          font: "inherit",
          lineHeight: 1.5,
          resize: "vertical",
          background: "var(--ui-canvas)",
          color: "var(--ui-ink)",
        }}
      />
    </label>
  );
}
