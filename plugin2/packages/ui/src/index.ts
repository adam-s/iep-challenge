/**
 * @plugin/ui — framework UI primitives for the plugin-first system.
 *
 * After the rage-quit: this package contains ONLY the framework
 * primitives that the host + plugins depend on for the
 * load → activate → resolve → render chain. No visual components.
 *
 * What lives here:
 *   - Extension data refs (routeDataRef, navItemDataRef, pageHelpDataRef)
 *   - Extension factories (createAppLayoutExtension, etc.)
 *   - Blueprints (PageBlueprint, NavItemBlueprint, PageHelpBlueprint)
 *   - Hooks (useApi, useNavigation, useRouteRef, useServerAction)
 *   - Providers (ApiProvider, RouteRefProvider, ServerActionProvider)
 *   - Route resolution (matchRoute)
 *   - The registerHostUIRoots seam
 *   - Form description helpers (describeForm, walkDescriptor)
 *   - Design tokens (tokens.css)
 *
 * Visual primitives (Button, Avatar, Badge, PageHeader, PageShell,
 * Text, Eyebrow, WorkspaceCard, RightRail, MessageBubble, form inputs,
 * etc.) are exported below — see the export blocks. They are rebuilt
 * for the design family the rebuild targets, NOT carried over from
 * plugin/: a new primitive is built inline in the first plugin that
 * needs it, then lifted here on second use (use the primitive; don't
 * re-inline the pattern). See plugin2/temp/visual-inventory.md and
 * plugin2/patterns/.
 */

export { describeForm, walkDescriptor } from "./describeForm.js";

export {
  navItemDataRef,
  pageHelpDataRef,
  reactElementDataRef,
  routeDataRef,
  type NavItemData,
  type PageHelpContent,
  type PageHelpData,
  type PageHelpSection,
  type PageRenderContext,
  type PageRenderFn,
  type RouteData,
} from "./coreExtensionData.js";

export {
  createAppLayoutExtension,
  createAppNavExtension,
  createAppRoutesExtension,
} from "./appRootExtensions.js";

export {
  PageBlueprint,
  NavItemBlueprint,
  PageHelpBlueprint,
} from "./blueprints.js";

export { matchRoute, type RouteMatch } from "./matchRoute.js";

export {
  ApiProvider,
  useApi,
  type ApiHolder,
  type ApiProviderProps,
} from "./useApi.js";

export { useNavigation, type Navigation } from "./useNavigation.js";
export { useRealtime } from "./useRealtime.js";

export {
  registerHostUIRoots,
  type HostUIRootRenderers,
} from "./registerHostUIRoots.js";

export {
  ServerActionProvider,
  useServerAction,
  type ServerActionResult,
  type ServerActionRunner,
} from "./useServerAction.js";

export {
  RouteRefProvider,
  useRouteRef,
  type RouteBinding,
  type RouteBindings,
} from "./useRouteRef.js";

export {
  Avatar,
  personaKindToAvatarTone,
  type AvatarTone,
} from "./primitives/Avatar.js";
export {
  Eyebrow,
  type EyebrowTone,
} from "./primitives/Eyebrow.js";
export { KeyValueField } from "./primitives/KeyValueField.js";
export {
  Button,
  type ButtonVariant,
} from "./primitives/Button.js";
export { PageHeader } from "./primitives/PageHeader.js";
export { PageShell } from "./primitives/PageShell.js";
export { PersonChip, type PartyLike } from "./primitives/PersonChip.js";
export { WorkspaceCard } from "./primitives/WorkspaceCard.js";
export { Badge, type BadgeTone } from "./primitives/Badge.js";
export {
  StateTimeline,
  type StateTimelineProps,
  type TimelineNode,
  type TimelineNodeBlocker,
  type TimelineNodeStatus,
} from "./primitives/StateTimeline.js";
export { Text } from "./primitives/Text.js";
export { RightRail } from "./primitives/RightRail.js";
export { MetadataColumn } from "./primitives/MetadataColumn.js";
export { MessageBubble } from "./primitives/MessageBubble.js";
export {
  DateTime,
  type DateTimeFormat,
} from "./primitives/DateTime.js";
export { EmptyState } from "./primitives/EmptyState.js";
export { useClickOutside } from "./hooks/useClickOutside.js";
export { TextInput } from "./primitives/TextInput.js";
export { Select } from "./primitives/Select.js";
export { Picker } from "./primitives/Picker.js";
export { FilterBar, type SortOption } from "./primitives/FilterBar.js";
export {
  appendFilterParams,
  applyQueryFilter,
  applySort,
  formatFilteredCount,
  type Comparator,
} from "./listOperations.js";
export {
  TYPOGRAPHY,
  typographyStyle,
  type TypographyRole,
} from "./typography.js";
