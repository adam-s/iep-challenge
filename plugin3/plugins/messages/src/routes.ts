/**
 * Route ref for the conversation surface, declared once so the page that
 * REGISTERS the route and any component that LINKS to it share the same ref.
 * Keyed by the document id — the conversation hangs off the document (the IEP).
 */
import { createRouteRef } from "@keystone/frontend-plugin-api";

export const threadRoute = createRouteRef({ params: ["documentId"] });
