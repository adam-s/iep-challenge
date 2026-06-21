/**
 * Schema for the example plugin's `gates` config section.
 *
 * Demonstrates: identity field, enum with floor, optional fields,
 * keyed list merge strategy.
 */
import { c, type Infer } from "@plugin/core";

export const Gate = c.object({
  id: c.string().identity().label("Gate ID"),
  severity: c
    .enum(["block", "warn", "off"])
    .default("block")
    .floor()
    .label("Severity"),
  citation: c.string().optional().widget("textarea").label("Citation"),
});
export type Gate = Infer<typeof Gate>;

export const Gates = c.list(Gate).merge("keyed").orderable().label("Gates");
