import {
  HUMAN_MESSAGE_BODY_MAX,
  HUMAN_MESSAGE_BODY_MIN,
} from "../messaging";
import { z } from "zod";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Messaging Phase 3 — declarative mutation for a human-composed
// message sent into a thread. Wraps services.messages.sendHumanMessage
// (which carries the audience floor + body-length floor) and emits a
// `message.sent` audit row inside the same transaction.
//
// Policy is permissive at the kind level (any persona that can be in a
// thread's audience can send into it) because the load-bearing access
// check is the audience-set check inside sendHumanMessage — guardians,
// case_managers, teachers, specialists, administrators, and even
// auditors all show up in different thread kinds, and the audience
// projection (not the persona kind) decides who can write.
//
// Audit verb: "message.sent". resourceKind "communication_thread" so
// the audit ledger groups every send into a thread under the same
// aggregateId, which keeps the FERPA §99.32(d) access log shape
// consistent with the system-posted message verb already in flight.

export const messageSentSchema = z.object({
  threadId: z.string().uuid(),
  body: z
    .string()
    .trim()
    .min(HUMAN_MESSAGE_BODY_MIN, "Message body cannot be empty.")
    .max(
      HUMAN_MESSAGE_BODY_MAX,
      `Message body exceeds the ${HUMAN_MESSAGE_BODY_MAX}-character limit.`,
    ),
});

type MessageSentServices = Pick<Services, "db" | "audit" | "messages">;

type MessageSentOutput = {
  messageId: string;
  threadId: string;
  bodyLength: number;
  origin: "human";
};

export const messageSentMutation: MutationDefinition<
  typeof messageSentSchema,
  MessageSentOutput,
  MessageSentServices
> = {
  name: "message.sent",
  schema: messageSentSchema,
  // Every writer persona kind can land in some thread's audience set,
  // so we leave the kind floor open for them and let the audience-
  // resolution check inside sendHumanMessage do the work. Auditor is
  // omitted on purpose: the audit persona is read-only across every
  // messaging surface (FERPA §99.31(a)(1)(ii) access-log carve-out),
  // and the policy layer should not list it as a writer even though
  // sendHumanMessage's audience check would refuse the call anyway.
  policy: [
    "guardian",
    "case_manager",
    "teacher",
    "specialist",
    "administrator",
  ],

  mutate: async (tx, services, input, persona): Promise<MessageSentOutput> => {
    const message = await services.messages.sendHumanMessage(tx, {
      threadId: input.threadId,
      senderPersonId: persona.personId,
      body: input.body,
    });
    return {
      messageId: message.id,
      threadId: input.threadId,
      bodyLength: message.body.length,
      origin: "human",
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "message.sent",
      resourceKind: "communication_thread",
      resourceId: output.threadId,
      metadata: {
        messageId: output.messageId,
        bodyLength: output.bodyLength,
        origin: output.origin,
      },
    },
  ],
};
