import { rsvpSchema } from "@iep/domain/forms";
import type { ARDParticipant } from "@iep/domain/machines";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Implementer-side RSVP. Mutates meetings.participants jsonb directly;
// no ARD machine transition fires (the case-manager-side
// record_attendance event handles at-meeting attendance separately).

type Need = Pick<Services, "db" | "audit" | "ieps">;
type Out = {
  meetingId: string;
  iepVersionId: string;
  response: "accept" | "decline_with_input";
  writtenInputLength?: number;
  personaKind: string;
};

export const rsvpRecordedMutation: MutationDefinition<
  typeof rsvpSchema,
  Out,
  Need
> = {
  name: "ard.rsvp",
  schema: rsvpSchema,
  policy: [],
  mutate: async (tx, services, input, persona) => {
    const meeting = await services.ieps.getMeetingById(tx, input.meetingId);
    if (!meeting) throw new Error("Meeting not found");
    if (meeting.finalizedAt) throw new Error("This meeting is already finalized.");

    const participants = (meeting.participants ?? []) as ARDParticipant[];
    const me = participants.find((p) => p.personId === persona.personId);
    if (!me) {
      throw new Error("You're not on the participant roster for this ARD.");
    }

    const at = new Date().toISOString();
    const next: ARDParticipant[] = participants.map((p) => {
      if (p.personId !== persona.personId) return p;
      if (input.payload.response === "accept") return { ...p, confirmedAt: at };
      return {
        ...p,
        excused: { excusedAt: at, agreementOnFile: true },
        writtenInput: input.payload.writtenInput,
      };
    });

    await services.ieps.updateMeeting(tx, input.meetingId, {
      participants: next as never,
    });
    return {
      meetingId: input.meetingId,
      iepVersionId: meeting.iepVersionId,
      response: input.payload.response,
      writtenInputLength:
        input.payload.response === "decline_with_input"
          ? input.payload.writtenInput.length
          : undefined,
      personaKind: persona.kind,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action:
        output.response === "accept"
          ? "ard.rsvp_accepted"
          : "ard.rsvp_declined_with_input",
      resourceKind: "meeting",
      resourceId: output.meetingId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      metadata: {
        personaKind: output.personaKind,
        response: output.response,
        ...(output.writtenInputLength !== undefined
          ? { writtenInputLength: output.writtenInputLength }
          : {}),
      },
    },
  ],
};
