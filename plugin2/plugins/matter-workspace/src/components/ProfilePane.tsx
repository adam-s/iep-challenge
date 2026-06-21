import type { ReactNode } from "react";
import {
  Badge,
  DateTime,
  Eyebrow,
  KeyValueField,
  PersonChip,
  Text,
  type BadgeTone,
} from "@plugin/ui";
import {
  getParty,
  type ActivityItem,
  type DocumentSummary,
} from "../mockData.js";
import styles from "./ProfilePane.module.css";

interface ProfilePaneProps {
  readonly document: DocumentSummary;
  readonly closeHref: string;
  readonly openHref: string;
  readonly typeLabel: string;
  readonly relatedActivity: readonly ActivityItem[];
  readonly versionCount: number;
}

const SOURCE_DISPLAY: Record<DocumentSummary["source"], string> = {
  district: "District",
  state: "State",
  federal: "Federal",
  school: "School",
  parent: "Parent",
  publisher: "Publisher",
  ai_generated: "AI generated",
};

type StatePill = { readonly tone: BadgeTone; readonly label: string };
const STATE_TO_PILL: Readonly<Record<string, StatePill>> = {
  drafted: { tone: "muted", label: "Draft" },
  sent: { tone: "info", label: "Sent" },
  acknowledged: { tone: "accent", label: "Acknowledged" },
  objected: { tone: "warn", label: "Objected" },
  voided: { tone: "muted", label: "Voided" },
  draft: { tone: "muted", label: "Draft" },
  in_review: { tone: "warn", label: "In review" },
  signed: { tone: "accent", label: "Signed" },
  finalized: { tone: "accent", label: "Final" },
  superseded: { tone: "muted", label: "Superseded" },
  revoked: { tone: "muted", label: "Revoked" },
};

export function ProfilePane(props: ProfilePaneProps): ReactNode {
  const { document } = props;
  const pill = STATE_TO_PILL[document.state] ?? {
    tone: "muted",
    label: document.state,
  };
  const author = getParty(document.authorPartyId);
  const recipients = document.recipientPartyIds
    .map((id) => getParty(id))
    .filter((p): p is NonNullable<typeof p> => p !== undefined);
  const latestActivity = props.relatedActivity.slice(0, 3);

  return (
    <div data-component="profile-pane" className={styles.root}>
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <Eyebrow tone="subtle">{props.typeLabel}</Eyebrow>
          <a
            href={props.closeHref}
            aria-label="Close document preview"
            data-component="profile-pane-close"
            className={styles.closeLink}
          >
            ×
          </a>
        </div>
        <h2 className={styles.title}>{document.title}</h2>
        <div>
          <Badge tone={pill.tone}>{pill.label}</Badge>
        </div>
      </header>

      <a href={props.openHref} data-component="profile-pane-open" className={styles.openCta}>
        Open document →
      </a>

      <Section label="Summary">
        <Text role="prose">{document.previewLine}</Text>
      </Section>

      <Section label="Key details">
        <div className={styles.keyDetailsList}>
          <KeyValueField
            label="Source"
            value={SOURCE_DISPLAY[document.source]}
          />
          <KeyValueField label="Last updated" value={document.updatedAt} />
          <KeyValueField
            label="Versions"
            value={
              props.versionCount === 0
                ? "1 (current only)"
                : `${String(props.versionCount + 1)} (current + ${String(props.versionCount)} historical)`
            }
          />
          <KeyValueField label="Document id" value={document.id} mono />
        </div>
      </Section>

      {(author !== undefined || recipients.length > 0) && (
        <Section
          label={`People & parties · ${String((author !== undefined ? 1 : 0) + recipients.length)}`}
        >
          <div className={styles.peopleList}>
            {author !== undefined && (
              <div className={styles.peopleGroup}>
                <Eyebrow tone="subtle">Author</Eyebrow>
                <PersonChip party={author} href={`/people/${author.id}`} />
              </div>
            )}
            {recipients.length > 0 && (
              <div className={styles.peopleGroup}>
                <Eyebrow tone="subtle">
                  Recipients · {String(recipients.length)}
                </Eyebrow>
                <div className={styles.peopleChips}>
                  {recipients.map((p) => (
                    <PersonChip
                      key={p.id}
                      party={p}
                      href={`/people/${p.id}`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {latestActivity.length > 0 && (
        <Section label={`Recent activity · ${String(props.relatedActivity.length)}`}>
          <ul className={styles.activityList}>
            {latestActivity.map((item) => {
              const actor = getParty(item.actorPartyId);
              return (
                <li key={item.recordId} className={styles.activityItem}>
                  <strong className={styles.activityActor}>
                    {actor?.displayName ?? item.actorPartyId}
                  </strong>{" "}
                  <span>{item.summary}</span>
                  <div className={styles.activityFooter}>
                    <DateTime iso={item.at} format="day" color="var(--ui-subtle)" />
                    <Text role="meta" as="span" color="var(--ui-subtle)">
                      {" · "}
                      {item.eventId}
                    </Text>
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section(props: { label: string; children: ReactNode }): ReactNode {
  return (
    <section className={styles.section}>
      <Eyebrow>{props.label}</Eyebrow>
      {props.children}
    </section>
  );
}
