/**
 * @plugin/ui — UI primitives for the plugin-first framework.
 *
 * Phase-by-phase build-out:
 *   Phase 4.1 — describeForm + walkDescriptor             (this iteration)
 *   Phase 4.2 — Default widget registry (React components)
 *   Phase 4.3 — FormRenderer component
 *   Phase 4.4 — ProvenanceChip
 *   Phase 4.5 — MergedPreview (live)
 *
 * Phase 4.1 ships the pure-data helpers — no React dependency yet.
 */
export { describeForm, walkDescriptor } from "./describeForm.js";
export {
  BooleanWidget,
  EnumWidget,
  KeyedListWidget,
  NumberWidget,
  StringWidget,
  defaultWidgets,
  type AnyWidget,
  type WidgetProps,
} from "./widgets/index.js";
export { FormRenderer, type FormRendererProps } from "./FormRenderer.js";
export {
  ProvenanceChip,
  type ProvenanceChipProps,
} from "./ProvenanceChip.js";
export type { ProvenanceMap } from "./types.js";
export {
  MergedPreview,
  useMergedPreview,
  type MergedPreviewProps,
  type PreviewLike,
  type PreviewState,
  type UseMergedPreviewOptions,
} from "./MergedPreview.js";
export {
  PersonaSwitcher,
  type PersonaOption,
  type PersonaSwitcherProps,
} from "./PersonaSwitcher.js";
export {
  PersonaChip,
  type PersonaChipProps,
  avatarColorFor,
  initialsOf,
} from "./PersonaChip.js";
export {
  RelativeTime,
  formatRelative,
  type RelativeTimeProps,
} from "./RelativeTime.js";
export { LiveRelativeTime } from "./LiveRelativeTime.js";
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
export { HelpDrawer, type HelpDrawerProps } from "./HelpDrawer.js";
export { Drawer, type DrawerProps } from "./Drawer.js";
export {
  useRealtimeEvents,
  useRealtimeRefresh,
  type RealtimeMessage,
} from "./useRealtimeEvents.js";
export {
  RealtimeRefresh,
  type RealtimeRefreshProps,
} from "./RealtimeRefresh.js";
export { RealtimeToast } from "./RealtimeToast.js";
export { buildRouteTree } from "./routeTree.js";
export { matchRoute, type RouteMatch } from "./matchRoute.js";
export {
  ApiProvider,
  useApi,
  type ApiHolder,
  type ApiProviderProps,
} from "./useApi.js";
export { Link, type LinkProps } from "./Link.js";
export { useNavigation, type Navigation } from "./useNavigation.js";
export {
  registerHostUIRoots,
  type HostUIRootRenderers,
} from "./registerHostUIRoots.js";
export {
  AppShell,
  type AppShellProps,
  type SidebarItem,
  type SidebarSection,
} from "./AppShell.js";
export { PageHeader, type PageHeaderProps } from "./PageHeader.js";
export { ProvenancePanel, type ProvenancePanelProps } from "./ProvenancePanel.js";
export {
  SectionEditor,
  type SectionEditorProps,
  type ApplyOpsResult,
} from "./SectionEditor.js";
export { CommitForm, type CommitFormProps } from "./CommitForm.js";
export {
  createConfigContext,
  type ConfigContext,
} from "./createConfigContext.js";

// Avatar is a domain-agnostic visual primitive (initials + seeded
// color). Per D-0036, it stays in @plugin/ui; messages/meetings
// domain UI moved into their owning plugin packages.
export { Avatar, type AvatarProps } from "./primitives/Avatar.js";

// Iter 80aa — typography atoms (Eyebrow / Meta / Body / CountChip)
// + CTA atom (LinkButton). All five use only Tailwind utilities
// from the 80y @theme block — zero inline style. Absorb the bulk
// of inline `style={{ fontSize|color }}` patterns across the
// codebase.
export {
  Eyebrow,
  type EyebrowProps,
  type EyebrowTone,
} from "./primitives/Eyebrow.js";
export { Meta, type MetaProps, type MetaTone } from "./primitives/Meta.js";
export {
  Body,
  type BodyProps,
  type BodyTone,
  type BodyWeight,
} from "./primitives/Body.js";
export {
  CountChip,
  type CountChipProps,
  type CountChipTone,
} from "./primitives/CountChip.js";
export {
  LinkButton,
  type LinkButtonProps,
  type LinkButtonVariant,
  type LinkButtonSize,
} from "./primitives/LinkButton.js";

// Iter 80aa.2 — container primitives. Surface (bare bordered box),
// Callout (tone-soft notice), FacetLink (URL-driven left-rail
// filter row). All three use only Tailwind utilities from the 80y
// @theme — zero inline style except for callsite-driven dot colors
// on FacetLink.
export {
  Surface,
  type SurfaceProps,
  type SurfaceVariant,
  type SurfacePadding,
} from "./primitives/Surface.js";
export {
  Callout,
  type CalloutProps,
  type CalloutTone,
} from "./primitives/Callout.js";
export { FacetLink, type FacetLinkProps } from "./primitives/FacetLink.js";

// Iter 59 atomic primitives — the design-system foundation. Each
// replaces a class of inline markup drift documented in
// plugin/temp/design-system.md.
export {
  SectionHeader,
  type SectionHeaderProps,
  type SectionHeaderSize,
} from "./primitives/SectionHeader.js";
export {
  SummaryStat,
  type SummaryStatProps,
  type SummaryStatTone,
  type SummaryStatLayout,
} from "./primitives/SummaryStat.js";
export {
  MetaList,
  type MetaListProps,
  type MetaListItem,
  type MetaListSize,
} from "./primitives/MetaList.js";
export {
  PersonRow,
  type PersonRowProps,
  type PersonRowPerson,
  type PersonRowVariant,
  type PersonRowDensity,
} from "./primitives/PersonRow.js";

// Iter 60 composition primitives — generic ItemRow + KeyValueGrid +
// the layouts/ family for page-level composition.
export {
  ItemRow,
  type ItemRowProps,
  type ItemRowVariant,
  type ItemRowDensity,
} from "./primitives/ItemRow.js";
export {
  KeyValueGrid,
  type KeyValueGridProps,
  type KeyValueGridRow,
  type KeyValueGridDensity,
} from "./primitives/KeyValueGrid.js";
export {
  SectionStack,
  type SectionStackProps,
  type SectionStackLevel,
} from "./layouts/SectionStack.js";
export {
  DetailLayout,
  type DetailLayoutProps,
  type DetailLayoutPadding,
} from "./layouts/DetailLayout.js";
export {
  ListLayout,
  type ListLayoutProps,
} from "./layouts/ListLayout.js";

// Iter 61: vertical-rail timeline primitive (extracted from
// plugins/meetings/src/components/StudentJourney). Domain-blind:
// the caller passes events + an optional icon component per event,
// the primitive renders rail + dots + cards.
export {
  Timeline,
  type TimelineProps,
  type TimelineEvent,
  type TimelineEventStatus,
} from "./primitives/Timeline.js";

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
  Button,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from "./primitives/Button.js";
export {
  Badge,
  type BadgeProps,
  type BadgeSize,
  type BadgeVariant,
} from "./primitives/Badge.js";
export { Card, type CardProps } from "./primitives/Card.js";
export { rewriteForViewer, viewerNamesFor } from "./rewriteForViewer.js";
export { EmptyState, type EmptyStateProps } from "./primitives/EmptyState.js";
export {
  EntityListWorkspace,
  type EntityListWorkspaceProps,
  type FacetColumnSpec,
  type FacetItemSpec,
  type RosterStatSpec,
} from "./primitives/EntityListWorkspace.js";
export {
  Select,
  type SelectProps,
  type SelectOption,
} from "./primitives/Select.js";
export {
  FieldList,
  type FieldListProps,
  type FieldListItem,
} from "./primitives/FieldList.js";
export {
  AvailabilityHeatmap,
  type AvailabilityHeatmapProps,
  type AvailabilityRow,
  type AvailabilitySlot,
  type AvailabilityStatus,
} from "./primitives/AvailabilityHeatmap.js";
export {
  ButtonBar,
  Field,
  FormError,
  FormFooter,
  FormSection,
  TextArea,
  TextInput,
  type ButtonBarProps,
  type FieldProps,
  type FormErrorProps,
  type FormFooterProps,
  type FormSectionProps,
  type TextAreaProps,
  type TextInputProps,
} from "./primitives/Form.js";
export {
  FormCard,
  type FormCardProps,
  type FormCardMaxWidth,
  type FormCardGap,
} from "./primitives/FormCard.js";
export {
  PersonaGate,
  type PersonaGateProps,
  type PersonaSubject,
} from "./primitives/PersonaGate.js";
export {
  StatusDot,
  type StatusDotProps,
  type StatusDotTone,
} from "./primitives/StatusDot.js";
export {
  DataTable,
  type DataTableProps,
  type DataTableColumn,
  type DataTableDensity,
  type DataTableAlign,
} from "./primitives/DataTable.js";
export {
  PageToolbar,
  DensityToggle,
  type PageToolbarProps,
  type PageToolbarFilterChip,
  type DensityToggleProps,
  type DensityValue,
} from "./primitives/PageToolbar.js";
export {
  StageProgress,
  type StageProgressProps,
  type Stage,
  type StageStatus,
} from "./primitives/StageProgress.js";
export {
  CollapsibleCard,
  type CollapsibleCardProps,
} from "./primitives/CollapsibleCard.js";
export {
  ActivityCard,
  type ActivityCardProps,
  type ActivityCardTone,
} from "./primitives/ActivityCard.js";
export {
  DocumentCard,
  type DocumentCardProps,
  type DocumentCardTone,
  type DocumentFieldRow,
  type DocumentRosterRow,
} from "./primitives/DocumentCard.js";
export {
  WidgetCard,
  type WidgetCardProps,
} from "./primitives/WidgetCard.js";
export {
  ViewsTabs,
  type ViewsTabsProps,
  type ViewsTabsTab,
} from "./primitives/ViewsTabs.js";
export {
  InnerTabs,
  type InnerTabsProps,
  type InnerTabsTab,
} from "./primitives/InnerTabs.js";
export {
  FacetList,
  FacetItem,
  type FacetListProps,
  type FacetItemProps,
} from "./primitives/FacetList.js";
export {
  WidgetStatRow,
  type WidgetStatRowProps,
} from "./primitives/WidgetStatRow.js";
export {
  BreakdownRow,
  type BreakdownRowProps,
} from "./primitives/BreakdownRow.js";
export {
  WorkspaceTitleBar,
  type WorkspaceTitleBarProps,
} from "./primitives/WorkspaceTitleBar.js";
export {
  ListWorkspace,
  type ListWorkspaceProps,
} from "./primitives/ListWorkspace.js";
export {
  DetailWorkspace,
  type DetailWorkspaceProps,
} from "./primitives/DetailWorkspace.js";
// Iter 79g — Outlook-inspired mail layout.
export {
  MailLayout,
  type MailLayoutProps,
} from "./primitives/MailLayout.js";
export {
  MailRow,
  type MailRowProps,
} from "./primitives/MailRow.js";
export {
  MailGroupHeader,
  type MailGroupHeaderProps,
} from "./primitives/MailGroupHeader.js";
export {
  FocusedOtherTabs,
  type FocusedOtherTab,
  type FocusedOtherTabsProps,
} from "./primitives/FocusedOtherTabs.js";
export {
  FolderList,
  FolderItem,
  type FolderListProps,
  type FolderItemProps,
} from "./primitives/FolderList.js";
// Iter 79l — Salesforce Health Cloud day-view timeline.
export {
  DayTimeline,
  type DayTimelineProps,
  type DayTimelineEvent,
} from "./primitives/DayTimeline.js";
// Iter 77 step 2: tone + appearance added to Badge as canonical axes.
// The legacy `variant` prop continues to work via VARIANT_TO_TONE.
export type { BadgeTone, BadgeAppearance } from "./primitives/Badge.js";

// Re-export the descriptor type for convenience so consumers don't
// have to dual-import from @plugin/core.
export type { FormDescriptor } from "@plugin/core";
