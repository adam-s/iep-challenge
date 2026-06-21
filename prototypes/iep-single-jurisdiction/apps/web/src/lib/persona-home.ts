import type { PersonaKind } from "@iep/domain/rights";

// Single-app shape: every persona's landing path is a route in this
// app. No cross-origin redirects, no env-driven app URLs.
export function personaHome(kind: PersonaKind): string {
  switch (kind) {
    case "guardian":
      return "/parent";
    case "case_manager":
      return "/case-manager";
    case "teacher":
      return "/teacher";
    case "specialist":
      return "/specialist";
    case "administrator":
      return "/admin";
    case "auditor":
      return "/audit";
    default:
      return "/";
  }
}
