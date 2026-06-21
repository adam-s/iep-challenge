/**
 * Runtime access-control machinery — folded into `@plugin/runtime`
 * because every server action goes through it (Tranche H.1).
 *
 * The framework owns: registry assembly from plugin manifests, the
 * boot-time graph validator, the pure DSL evaluator, the projection
 * compiler, and the `AccessControlApi` impl behind
 * `accessControlApiRef` in `@plugin/core`. Plugins contribute
 * vocabulary; the runtime enforces.
 */
export {
  AccessControlRegistry,
  type ProjectionCompiled,
} from "./registry.js";
export {
  validateAccessControlGraph,
} from "./graphValidator.js";
export type { GraphValidationContext } from "./graphValidator.js";
export {
  evaluatePolicy,
  type EvaluationContext,
} from "./evaluator.js";
export { AccessControlApiImpl } from "./api.js";
