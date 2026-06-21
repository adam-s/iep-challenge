import { createApiRef } from "@plugin/core";
import type { MessageApi } from "./types.js";

export const messageApiRef = createApiRef<MessageApi>({
  id: "plugin.messages",
});
