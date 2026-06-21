import { z } from "zod";
import { PWN_DELIVERY_CHANNELS } from "../pwn";

// "Send PWN" form schema — delivers a drafted PWN through a chosen channel.
// State-machine gate lives in @iep/domain/pwn/machine.nextPwnStatus.

export const pwnSendSchema = z.object({
  pwnId: z.string().uuid(),
  deliveryChannel: z.enum(PWN_DELIVERY_CHANNELS),
});

export type PwnSendInput = z.infer<typeof pwnSendSchema>;
