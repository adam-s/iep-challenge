// MeetingNoticeRenderer — surfaces the §300.322(b) body on the
// document detail page. Mirrors PwnBody's shape: read-only prose
// fields, one per required element. Editing lives on a separate
// composer (later slice); this is the read+commit surface that
// the parent (and the staff confirming the notice) reads.
//
// Persona register: family-facing copy by default. Staff readers
// see the same body — meeting notices are addressed TO the
// parent, so even the staff register is "you" copy.

import type { ReactNode } from "react";
import { profileBody, type Document } from "@plugin/document";
import { KeyValueField, Text } from "@plugin/ui";
import {
  MEETING_NOTICE_KEYS,
  type MeetingNoticeFieldKey,
  type MeetingNoticeProfile,
} from "./types.js";

const FIELD_LABELS: Record<MeetingNoticeFieldKey, string> = {
  purpose: "Why we're meeting",
  dateTime: "When",
  location: "Where",
  requiredAttendees: "Who will be there",
  alternativeMeans: "If you can't attend in person",
  parentRights: "Your rights at this meeting",
  parentRequestedItems: "Items you asked to add",
  stateAssessmentNotice: "State assessment participation",
};

function parseProfile(doc: Document): MeetingNoticeProfile {
  const raw = profileBody<Record<string, unknown>>(doc);
  const out: Record<string, string> = {};
  for (const key of MEETING_NOTICE_KEYS) {
    const v = raw[key];
    if (typeof v === "string" && v.length > 0) out[key] = v;
  }
  return out as MeetingNoticeProfile;
}

export function renderMeetingNoticeBody(document: Document): ReactNode {
  const profile = parseProfile(document);
  const populatedKeys = MEETING_NOTICE_KEYS.filter(
    (k) => profile[k] !== undefined,
  );
  if (populatedKeys.length === 0) {
    return (
      <Text role="prose">
        <em>
          This notice has no body yet — the case manager needs to fill in
          the §300.322(b) fields before sending.
        </em>
      </Text>
    );
  }
  return (
    <div data-component="meeting-notice-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {MEETING_NOTICE_KEYS.map((key) =>
        profile[key] !== undefined ? (
          <KeyValueField
            key={key}
            label={FIELD_LABELS[key]}
            value={profile[key] ?? ""}
            prose
          />
        ) : null,
      )}
    </div>
  );
}
