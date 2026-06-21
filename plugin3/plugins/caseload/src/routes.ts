/**
 * Route refs for the caseload surface, declared once so the page that REGISTERS
 * a route and the component that LINKS to it share the same ref instance
 * (useRouteRef resolves a ref to its mounted path).
 */
import { createRouteRef } from "@keystone/frontend-plugin-api";

/** The caseload list at /caseload. */
export const caseloadRoute = createRouteRef();

/**
 * A student's detail page at /student/:matterId/:tab — the active tab is a route
 * param, so each tab (detail · change · timeline · docs) is its own
 * deep-linkable endpoint (refresh / back / share preserve it).
 */
export const studentDetailRoute = createRouteRef({ params: ["matterId", "tab"] });

/** The admin People registry at /people (administrators only — gated in the page). */
export const peopleRoute = createRouteRef();
