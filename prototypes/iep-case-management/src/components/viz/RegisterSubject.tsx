"use client";

import { useRegisterVizSubject } from "./VizProvider";
import type { VizSubject } from "./types";

/**
 * Tiny client wrapper that lets server components hand a viz subject to the
 * registry. Renders nothing; just keeps the registration tied to the page's
 * lifecycle through a `useEffect`.
 *
 *   <RegisterSubject subject={...} />
 */
export function RegisterSubject({ subject }: { subject: VizSubject }) {
  useRegisterVizSubject(subject);
  return null;
}
