import type { EventBucket, MessagingBucket } from "./types";

// Ordered: top buckets fire first in the feed.
export const BUCKET_ORDER: Array<EventBucket | MessagingBucket> = [
  "signatures_requested",
  "awaiting_acknowledgement",
  "mentioned",
  "awaiting_reply",
  "ard_prep",
  "implementer_briefings_pending",
];

export const BUCKET_LABELS: Record<
  EventBucket | MessagingBucket,
  { heading: string; subhead: string }
> = {
  signatures_requested: {
    heading: "SIGNATURES REQUESTED",
    subhead: "you're a required reviewer",
  },
  awaiting_acknowledgement: {
    heading: "AWAITING ACKNOWLEDGEMENT",
    subhead: "outbound, recipient hasn't acknowledged",
  },
  mentioned: {
    heading: "MENTIONED",
    subhead: "someone @-tagged you",
  },
  awaiting_reply: {
    heading: "AWAITING YOUR REPLY",
    subhead: "inbound message in a thread you're on",
  },
  ard_prep: {
    heading: "ARD PREP",
    subhead: "thread tied to an upcoming meeting",
  },
  implementer_briefings_pending: {
    heading: "BRIEFINGS PENDING",
    subhead: "§300.323(d) — you need to acknowledge",
  },
};
