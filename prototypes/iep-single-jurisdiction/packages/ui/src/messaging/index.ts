// @iep/ui messaging primitives — visual chrome for the action-needed
// feed surface. Lifted from prototypes/iep-messaging/ per
// docs/messaging-spec.md §8. Pure presentational primitives; no fixture
// imports, no data loading, no I/O. Callers project their persona-
// specific row sets into these shapes in the service layer.

export { AudiencePill, type AudiencePillProps } from "./AudiencePill";
export { BucketHeader, type BucketHeaderProps } from "./BucketHeader";
export { CountdownChip, type CountdownChipProps } from "./CountdownChip";
export { FeedRow, type FeedRowProps } from "./FeedRow";
export { KindChip, type KindChipProps } from "./KindChip";
export {
  PinnedConversations,
  type PinnedConversationsProps,
} from "./PinnedConversations";
export { RecentActivity, type RecentActivityProps } from "./RecentActivity";
export {
  ThreadJustification,
  type ThreadJustificationProps,
} from "./ThreadJustification";
export { UpcomingStrip, type UpcomingStripProps } from "./UpcomingStrip";

export {
  BUCKET_ORDER,
  BUCKET_LABELS,
  bucketLabel,
  type FeedBucket,
} from "./buckets";

export type {
  ActivityEntry,
  EventBucket,
  EventFeedRow,
  FeedActionVerb,
  FeedRowItem,
  MessagingBucket,
  MessagingFeedRow,
  PinnedThread,
  StudentRef,
  ThreadAudience,
  UpcomingItem,
} from "./types";
