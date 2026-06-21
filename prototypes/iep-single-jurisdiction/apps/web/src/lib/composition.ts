import "server-only";

// Composition lives in @iep/services. This module is a single-import
// hop for app-side callers so they don't reach across workspace
// boundaries inline.
export {
  buildServices,
  getServices,
  closeServices,
  type Services,
  type ServicesConfig,
} from "@iep/services";
