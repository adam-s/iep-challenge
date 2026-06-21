/**
 * @keystone/config/node — the Node-only file loader. Kept out of the
 * package's main entry so `node:fs` / `yaml` never reach a frontend
 * bundle. Backends import `loadConfigFile` from here.
 */
import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { readConfig, type Config } from "./index.js";

/** Load the raw data object from a YAML (.yaml/.yml) or JSON (.json) file. */
export function loadConfigData(path: string): Record<string, unknown> {
  const raw = readFileSync(path, "utf8");
  const data: unknown = path.endsWith(".json") ? JSON.parse(raw) : parseYaml(raw);
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error(`config: ${path} must contain a top-level object`);
  }
  return data as Record<string, unknown>;
}

/** Load a Config from a YAML (.yaml/.yml) or JSON (.json) file. */
export function loadConfigFile(path: string): Config {
  return readConfig(loadConfigData(path));
}
