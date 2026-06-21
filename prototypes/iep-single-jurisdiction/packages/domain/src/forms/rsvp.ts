import { z } from "zod";

// §300.321(e) implementer RSVP. Two valid paths: accept (confirmedAt
// stamped) or decline_with_input (writtenInput required as the
// regulatory substitute for attendance).

export const rsvpSchema = z.object({
  meetingId: z.string().uuid(),
  payload: z.discriminatedUnion("response", [
    z.object({ response: z.literal("accept") }),
    z.object({
      response: z.literal("decline_with_input"),
      writtenInput: z
        .string()
        .transform((s) => s.trim())
        .refine((s) => s.length > 0, "Written input is required when declining."),
    }),
  ]),
});

export type RsvpInput = z.infer<typeof rsvpSchema>;
