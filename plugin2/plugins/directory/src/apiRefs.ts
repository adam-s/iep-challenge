import { createApiRef } from "@plugin/core";
import type { DirectoryApi } from "./types.js";

export const directoryApiRef = createApiRef<DirectoryApi>({
  id: "plugin.directory",
});
