/**
 * Union schema barrel — exposes every plugin-contributed Drizzle
 * table so drizzle-kit's `generate` sees the full set in one place.
 *
 * Each table is exported under a plugin-prefixed name to avoid
 * collisions: plugin-example contributes a `meetings` table (legacy
 * fixture from Phase 7), and plugin-meetings contributes its own
 * `meetings_meetings` table (plus 7 others). The drizzle CLI keys
 * by Drizzle table identity, not by export name, so the prefixed
 * exports keep TS happy without changing what hits Postgres.
 */
import {
  audiencesBroadcasts,
} from "@plugin/plugin-audiences";
import { meetings as exampleMeetings } from "@plugin/plugin-example";
// M3: messages plugin deleted — its schema (threads / messages /
// participants / people / systemEvents) no longer exists. The
// unified Post store lives in @plugin/plugin-feed (feed_posts).
import { feedPosts } from "@plugin/plugin-feed";
import {
  students as meetStudents,
  meetings as meetMeetings,
  meetingParticipants,
  auditLog as meetAuditLog,
  graphEdges as meetGraphEdges,
  consents as meetConsents,
  pwns as meetPwns,
  safeguards as meetSafeguards,
  stateMachineSnapshots as meetStateMachineSnapshots,
} from "@plugin/plugin-meetings";

export const audiences_broadcasts = audiencesBroadcasts;
export const example_meetings = exampleMeetings;
export const feed_posts = feedPosts;
export const meetings_students = meetStudents;
export const meetings_meetings = meetMeetings;
export const meetings_participants = meetingParticipants;
export const meetings_audit_log = meetAuditLog;
export const meetings_graph_edges = meetGraphEdges;
export const meetings_consents = meetConsents;
export const meetings_pwns = meetPwns;
export const meetings_safeguards = meetSafeguards;
export const meetings_state_machine_snapshots = meetStateMachineSnapshots;
