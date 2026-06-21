import type { ReactNode } from "react";
import { Badge, DateTime, Eyebrow, Text, type BadgeTone } from "@plugin/ui";
import type { DocumentSummary, DocumentType } from "../mockData.js";
import styles from "./DocumentRow.module.css";

interface DocumentRowProps {
  readonly document: DocumentSummary;
  readonly href: string;
  readonly selected?: boolean;
}

const TYPE_GLYPH: Record<DocumentType, string> = {
  pwn: "📄",
  procedural_safeguards: "📜",
  iep: "📘",
  consent_evaluation: "✍",
  consent_placement: "✍",
  consent_records_release: "✍",
  evaluation_report: "📊",
  eligibility_determination: "🏷",
  mdr: "⚖",
  fba_bip: "📋",
  transition_plan: "🧭",
  progress_report: "📈",
  administrative_data: "🗂",
  service_log_summary: "⏱",
  reed: "🔍",
  meeting_notice: "📢",
  meeting_notes: "📝",
  message: "✉",
  phone_log: "☎",
  lesson: "📖",
  modified_lesson: "✨",
  curriculum_unit: "📚",
  student_work_sample: "🎯",
  assessment_result: "✓",
};

const TYPE_LABEL: Record<DocumentType, string> = {
  pwn: "PWN",
  procedural_safeguards: "Procedural Safeguards",
  iep: "IEP",
  consent_evaluation: "Consent (Eval)",
  consent_placement: "Consent (Placement)",
  consent_records_release: "Consent (Records)",
  evaluation_report: "Eval Report",
  eligibility_determination: "Eligibility",
  mdr: "MDR",
  fba_bip: "FBA/BIP",
  transition_plan: "Transition",
  progress_report: "Progress",
  administrative_data: "Admin Data",
  service_log_summary: "Service Log",
  reed: "REED",
  meeting_notice: "Mtg Notice",
  meeting_notes: "Mtg Notes",
  message: "Message",
  phone_log: "Phone Log",
  lesson: "Lesson",
  modified_lesson: "Modified Lesson",
  curriculum_unit: "Unit",
  student_work_sample: "Work Sample",
  assessment_result: "Assessment",
};

// Display pill for the doc.state value. Each plugin owns its own
// state vocabulary now (doc.state stores machine state values
// directly per Phase 1c), so this map is the union of known
// vocabularies — keyed by string + a default fallback for any
// state we don't have a custom pill for yet.
type StatePill = { readonly tone: BadgeTone; readonly label: string };
const STATE_TO_PILL: Readonly<Record<string, StatePill>> = {
  // PWN machine vocabulary
  drafted: { tone: "muted", label: "Draft" },
  sent: { tone: "info", label: "Sent" },
  acknowledged: { tone: "accent", label: "Acknowledged" },
  objected: { tone: "warn", label: "Objected" },
  voided: { tone: "muted", label: "Voided" },
  // Generic / legacy doc vocabulary (some seeded docs still use these)
  draft: { tone: "muted", label: "Draft" },
  in_review: { tone: "warn", label: "In review" },
  signed: { tone: "accent", label: "Signed" },
  finalized: { tone: "accent", label: "Final" },
  superseded: { tone: "muted", label: "Superseded" },
  revoked: { tone: "muted", label: "Revoked" },
};

function pillFor(state: string): StatePill {
  return (
    STATE_TO_PILL[state] ?? {
      tone: "muted",
      label: state,
    }
  );
}

export function DocumentRow(props: DocumentRowProps): ReactNode {
  const { document } = props;
  const pill = pillFor(document.state);
  return (
    <a
      data-component="document-row"
      data-selected={props.selected === true ? "true" : undefined}
      href={props.href}
      className={styles.row}
    >
      <span aria-hidden="true" className={styles.glyph}>
        {TYPE_GLYPH[document.type]}
      </span>
      <div className={styles.body}>
        <div className={styles.titleLine}>
          <Text role="body-row" as="span" className={styles.title}>
            {document.title}
          </Text>
          <Eyebrow as="span" tone="subtle">
            {TYPE_LABEL[document.type]}
          </Eyebrow>
        </div>
        <Text role="meta" as="p" className={styles.preview}>
          {document.previewLine}
        </Text>
      </div>
      <span className={styles.badgeSlot}>
        <Badge tone={pill.tone}>{pill.label}</Badge>
      </span>
      <span className={styles.date}>
        <DateTime iso={document.updatedAt} format="day" role="meta" color="var(--ui-subtle)" />
      </span>
    </a>
  );
}
