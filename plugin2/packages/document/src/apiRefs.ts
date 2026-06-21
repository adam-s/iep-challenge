import { createApiRef } from "@plugin/core";
import type { DocumentApi } from "./api.js";

export const documentApiRef = createApiRef<DocumentApi>({
  id: "plugin.document",
});
