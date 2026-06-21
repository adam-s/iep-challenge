export {
  EDGE_PREDICATES,
  PERSONA_KINDS,
  type EdgePredicate,
  type PersonaKind,
} from "./enums.js";

export {
  type Allow,
  type Deny,
  type GraphEdge,
  type Result,
  type Viewer,
  allow,
  deny,
} from "./types.js";

export {
  activeEdges,
  requireEdge,
  requireRole,
  viewerHasAnyEdgeTo,
  viewerHasEdgeTo,
  visibleObjectIds,
} from "./predicates.js";

export { MATTER_ACCESS_POLICY } from "./policyExpressions.js";
