import Link from "next/link";
import type { ReactNode } from "react";
import {
  Avatar,
  DateTime,
  Eyebrow,
  Text,
  personaKindToAvatarTone,
} from "@plugin/ui";
import { getParty, type ActivityItem } from "../mockData.js";
import styles from "./ActivityFeed.module.css";

interface ActivityFeedProps {
  readonly items: readonly ActivityItem[];
}

export function ActivityFeed(props: ActivityFeedProps): ReactNode {
  if (props.items.length === 0) {
    return (
      <Text role="prose" color="var(--ui-muted)">
        No activity yet.
      </Text>
    );
  }

  const groups = new Map<string, ActivityItem[]>();
  for (const item of props.items) {
    const day = item.at.slice(0, 10);
    const bucket = groups.get(day);
    if (bucket === undefined) groups.set(day, [item]);
    else bucket.push(item);
  }
  const orderedDays = [...groups.keys()].sort((a, b) => (a < b ? 1 : -1));

  return (
    <div data-component="activity-feed" className={styles.feed}>
      {orderedDays.map((day) => (
        <DayGroup key={day} day={day} items={groups.get(day) ?? []} />
      ))}
    </div>
  );
}

function DayGroup(props: {
  day: string;
  items: readonly ActivityItem[];
}): ReactNode {
  return (
    <section className={styles.dayGroup}>
      <Eyebrow tone="subtle" as="div">
        <DateTime
          iso={props.day}
          format="day"
          role="eyebrow"
          color="var(--ui-subtle)"
        />
      </Eyebrow>
      <ul className={styles.items}>
        {props.items.map((item) => (
          <ActivityFeedItem key={item.recordId} item={item} />
        ))}
      </ul>
    </section>
  );
}

function ActivityFeedItem(props: { item: ActivityItem }): ReactNode {
  const actor = getParty(props.item.actorPartyId);
  const actorName = actor?.displayName ?? props.item.actorPartyId;
  const tone = actor !== undefined ? personaKindToAvatarTone(actor.kind) : "muted";
  const initials = actor?.initials ?? "?";
  const eventLabel = humanizeEventId(props.item.eventId);
  const body: ReactNode = (
    <>
      <Avatar initials={initials} tone={tone} size={24} />
      <div className={styles.body}>
        <Text role="meta" color="var(--ui-ink-soft)">
          <strong className={styles.actorName}>{actorName}</strong>{" "}
          {props.item.summary}
        </Text>
        <span className={styles.footer}>
          <DateTime
            iso={props.item.at}
            format="time"
            role="eyebrow"
            color="var(--ui-subtle)"
          />
          {" · "}
          {eventLabel}
        </span>
      </div>
    </>
  );
  if (props.item.href !== undefined) {
    return (
      <li className={styles.itemListItem}>
        <Link
          href={props.item.href}
          className={styles.itemLink}
          aria-label={`${actorName} ${props.item.summary}`}
        >
          {body}
        </Link>
      </li>
    );
  }
  return <li className={styles.item}>{body}</li>;
}

const ACRONYM_WORDS = new Set([
  "PWN",
  "IEP",
  "MDR",
  "REED",
  "FBA",
  "BIP",
  "IDEA",
  "FERPA",
  "LRE",
  "IDP",
  "PLAAFP",
]);

function humanizeEventId(eventId: string): string {
  const spaced = eventId.replace(/[._]/g, " ").trim();
  if (spaced.length === 0) return eventId;
  const sentence = spaced.charAt(0).toUpperCase() + spaced.slice(1);
  return sentence
    .split(/\s+/)
    .map((w) => (ACRONYM_WORDS.has(w.toUpperCase()) ? w.toUpperCase() : w))
    .join(" ");
}
