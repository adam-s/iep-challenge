import { z } from "zod";
import { REQUIRED_SPECIAL_FACTORS } from "../machines/ard/machine";

// OBL-045 / 19 TAC §89.1050(o) — six special factors must be considered
// before the ARD can be recorded. The schema captures one boolean per
// required key (the 6 federal §300.324(a)(2) factors); presence is what
// the recordingGate enforces, so we require all 6 keys to be set.

const factorObject = REQUIRED_SPECIAL_FACTORS.reduce<
  Record<string, z.ZodBoolean>
>((acc, key) => {
  acc[key] = z.boolean();
  return acc;
}, {});

export const ardSpecialFactorsRecordedSchema = z.object({
  iepVersionId: z.string().uuid(),
  factors: z.object(factorObject),
});

export type ArdSpecialFactorsInput = z.infer<typeof ardSpecialFactorsRecordedSchema>;

export { REQUIRED_SPECIAL_FACTORS };
