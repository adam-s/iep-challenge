/**
 * Config schema for @plugin/plugin-__NAME__.
 *
 * Replace `__Name__Item` and `__Name__Section` with your domain
 * entity, then update the section name in src/index.ts's
 * `contributes.sections` map.
 *
 * Placeholders (both must be rewritten when scaffolding):
 *   __NAME__   — kebab/lowercase plugin id
 *   __Name__   — PascalCase type prefix
 */
import { c, type Infer } from "@plugin/core";

export const __Name__Item = c.object({
  id: c.string().identity().label("ID"),
  name: c.string().label("Name"),
});
export type __Name__Item = Infer<typeof __Name__Item>;

export const __Name__Section = c
  .list(__Name__Item)
  .merge("keyed")
  .orderable()
  .label("__Name__ items");
