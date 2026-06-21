/**
 * The ONE icon-prop type for the design system. Structural (a component taking a
 * className + optional aria-hidden), NOT lucide's nominal `LucideIcon` — the app
 * resolves a different `lucide-react` copy than this package, so a nominal type
 * fails to assign across the package boundary. Any lucide icon satisfies this.
 */
import { type ComponentType } from "react";

export type IconComponent = ComponentType<{
  readonly className?: string;
  readonly "aria-hidden"?: boolean;
}>;
