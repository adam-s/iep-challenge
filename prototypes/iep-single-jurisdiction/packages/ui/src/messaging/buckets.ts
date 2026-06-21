import type { EventBucket, MessagingBucket } from "./types";

// Bucket ordering + label registry — the section headings that group
// the action-needed feed.
//
// Lifted from prototypes/iep-messaging/src/lib/feed/buckets.ts and
// generalized away from the prototype's hardcoded persona loader; this
// module is pure data (no I/O, no fixture imports). Callers project
// their persona-specific row sets into these buckets in the service
// layer, then hand the ordered groups to BucketHeader.

export type FeedBucket = EventBucket | MessagingBucket;

/**
 * The canonical top-down order in which buckets fire on a persona's
 * action-needed surface. Signatures + acknowledgements + mentions sit
 * above the calmer "awaiting reply" / "meeting prep" / briefings
 * buckets so the most time-bound work is the first thing the persona
 * sees.
 *
 * Labels are persona-neutral by design so the registry is safe to render
 * on family chrome. Per-persona surfaces (e.g. a staff-only inbox that
 * wants the regional "ARD prep" phrasing) can pass a local label
 * override at the BucketHeader call-site instead of leaking acronyms
 * back into this registry.
 */
export const BUCKET_ORDER: readonly FeedBucket[] = [
  "signatures_requested",
  "awaiting_acknowledgement",
  "mentioned",
  "awaiting_reply",
  "ard_prep",
  "implementer_briefings_pending",
] as const;

export const BUCKET_LABELS: Record<
  FeedBucket,
  { heading: string; subhead: string }
> = {
  signatures_requested: {
    heading: "Signatures requested",
    subhead: "you're a required reviewer",
  },
  awaiting_acknowledgement: {
    heading: "Awaiting acknowledgement",
    subhead: "outbound, recipient hasn't acknowledged",
  },
  mentioned: {
    heading: "Mentioned",
    subhead: "someone @-tagged you",
  },
  awaiting_reply: {
    heading: "Awaiting your reply",
    subhead: "inbound message in a thread you're on",
  },
  ard_prep: {
    heading: "Meeting prep",
    subhead: "thread tied to an upcoming meeting",
  },
  implementer_briefings_pending: {
    heading: "Briefings pending",
    subhead: "implementer acknowledgement required",
  },
};

/**
 * Lookup the label for a bucket, returning `undefined` for unknown
 * inputs so BucketHeader can render nothing (vs. throwing) when handed
 * a string from a freshly-added but not-yet-registered bucket kind.
 */
export function bucketLabel(
  bucket: FeedBucket | string,
): { heading: string; subhead: string } | undefined {
  return BUCKET_LABELS[bucket as FeedBucket];
}
