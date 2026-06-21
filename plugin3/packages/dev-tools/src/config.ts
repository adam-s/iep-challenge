/**
 * One place to declare what the visual tools capture: routes × personas ×
 * viewport, plus the LLM-resize budget. Env overrides for ad-hoc runs.
 */
export interface PersonaSpec {
  readonly id: string;
  readonly kind: string;
}

export interface RouteSpec {
  readonly name: string;
  readonly path: string;
}

export interface DevToolsConfig {
  /** The SPA origin (Vite dev server). */
  readonly baseUrl: string;
  /** Where snapshots + the LLM-resized variants + the contact sheet are written. */
  readonly outDir: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly routes: ReadonlyArray<RouteSpec>;
  /** Personas to capture for `matrix` (each becomes the x-keystone-persona header). */
  readonly personas: ReadonlyArray<PersonaSpec>;
  /** The LLM-attachment variant: downscaled so Claude doesn't bill/clip an oversized image. */
  readonly llm: { readonly maxWidth: number; readonly quality: number };
}

export const defaultConfig: DevToolsConfig = {
  baseUrl: process.env["KS_BASE_URL"] ?? "http://localhost:3000",
  outDir: process.env["KS_SNAPSHOT_DIR"] ?? "snapshots/latest",
  viewport: { width: 1280, height: 800 },
  routes: [
    { name: "00-home", path: "/" },
    { name: "01-caseload", path: "/caseload" },
    { name: "02-student", path: "/student/m-sam" },
  ],
  personas: [
    { id: "casey", kind: "case_manager" },
    { id: "avery", kind: "administrator" },
    { id: "pat", kind: "family" },
  ],
  llm: { maxWidth: 1024, quality: 70 },
};
