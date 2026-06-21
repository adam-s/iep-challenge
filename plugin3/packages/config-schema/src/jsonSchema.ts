/**
 * JSON-schema exporter — emits a draft-07-ish JSON Schema from a SchemaNode
 * so config YAML files get editor autocomplete + validation (the perk
 * option C — raw JSON-schema — would have given natively). `.floor()` and
 * visibility ride as `x-floor` / `x-visibility` custom keywords (validators
 * ignore them; our own tooling reads them). This is for tooling, not the
 * authoritative validator — that remains the schema's own `.validate`.
 */
import type { FormDescriptor, SchemaNode } from "./schema.js";

export function toJsonSchema(schema: SchemaNode): Record<string, unknown> {
  return descToJsonSchema(schema.describe());
}

function descToJsonSchema(desc: FormDescriptor): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (desc.label !== undefined) out["title"] = desc.label;
  if (desc.description !== undefined) out["description"] = desc.description;
  if (desc.defaultValue !== undefined) out["default"] = desc.defaultValue;
  if (desc.bindingness === "floor") out["x-floor"] = true;
  if (desc.visibility !== undefined) out["x-visibility"] = desc.visibility;

  switch (desc.kind) {
    case "object": {
      out["type"] = "object";
      const fields = desc.fields ?? {};
      const properties: Record<string, unknown> = {};
      const required: string[] = [];
      for (const [key, child] of Object.entries(fields)) {
        properties[key] = descToJsonSchema(child);
        if (child.optional !== true && child.defaultValue === undefined) required.push(key);
      }
      out["properties"] = properties;
      if (required.length > 0) out["required"] = required;
      out["additionalProperties"] = false;
      break;
    }
    case "list": {
      out["type"] = "array";
      if (desc.itemDescriptor !== undefined) out["items"] = descToJsonSchema(desc.itemDescriptor);
      break;
    }
    case "string": {
      out["type"] = "string";
      if (desc.minLen !== undefined) out["minLength"] = desc.minLen;
      if (desc.maxLen !== undefined) out["maxLength"] = desc.maxLen;
      if (desc.regex !== undefined) out["pattern"] = desc.regex;
      break;
    }
    case "number": {
      out["type"] = "number";
      if (desc.gte !== undefined) out["minimum"] = desc.gte;
      if (desc.lte !== undefined) out["maximum"] = desc.lte;
      break;
    }
    case "boolean": {
      out["type"] = "boolean";
      break;
    }
    case "enum": {
      out["enum"] = desc.enumValues ?? [];
      break;
    }
  }
  return out;
}
