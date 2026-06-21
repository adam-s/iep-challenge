// Bind-on-activate singleton for the MeetingApi — same pattern as
// plugin-iep + plugin-messages + plugin-directory.
//
// A plugin cannot consume its own ApiRef as a server-action dep
// (self-loop in the activation graph). This module-level singleton
// is the seam: activate() builds the api and calls bindMeetingApi;
// the action handler reads it via getBoundMeetingApi at call time.
//
// HMR-safe: the slot lives on globalThis via hmrSingleton so the
// binding survives Next.js bundling each "use server" boundary
// with its own copy of this module.

import { hmrSingleton } from "@plugin/runtime";
import type { MeetingApi } from "./api.js";

interface MeetingApiSlot {
  bound: MeetingApi | undefined;
}
const slot = hmrSingleton<MeetingApiSlot>("plugin-meeting.bound", () => ({
  bound: undefined,
}));

export function bindMeetingApi(api: MeetingApi): void {
  slot.read().bound = api;
}

export function getBoundMeetingApi(): MeetingApi {
  const bound = slot.read().bound;
  if (bound === undefined) {
    throw new Error(
      "plugin-meeting: MeetingApi not bound — plugin activate() must call bindMeetingApi(api)",
    );
  }
  return bound;
}
