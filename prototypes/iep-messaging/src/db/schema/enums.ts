import { pgEnum } from "drizzle-orm/pg-core";

// Mirrors iep-rights-graph but slimmed to what the messaging surface needs.

export const personKindEnum = pgEnum("person_kind", [
  "case_manager",
  "teacher",
  "specialist",
  "administrator",
  "evaluator",
  "guardian",
]);

export const privacyTierEnum = pgEnum("privacy_tier", [
  "policy_public",
  "district_internal",
  "student_restricted",
  "family_visible",
  "formal_record",
]);

export const messageChannelEnum = pgEnum("message_channel", [
  "email",
  "in_app",
  "portal",
  "sms",
  "paper",
]);

export const threadStatusEnum = pgEnum("thread_status", [
  "open",
  "escalated",
  "locked_for_formal_record",
  "archived",
]);

// Bucket each row falls into. Used at row-level so the feed query can return
// pre-bucketed rows; mirrors src/lib/feed/types.ts.
export const feedBucketEnum = pgEnum("feed_bucket", [
  "signatures_requested",
  "awaiting_acknowledgement",
  "implementer_briefings_pending",
  "mentioned",
  "awaiting_reply",
  "ard_prep",
]);
