export { cn } from "./lib/cn";
export { Button, buttonVariants, type ButtonProps } from "./components/ui/button";
export { ActButton, type ActButtonProps } from "./components/ui/act-button";
export { ActLink, type ActLinkProps } from "./components/ui/act-link";
export { actAttrs, type ActAttrsOptions } from "./components/ui/act-attrs";
export { Input, type InputProps } from "./components/ui/input";
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  cardVariants,
  type CardProps,
  type CardTitleProps,
} from "./components/ui/card";
export { ShellPage, type ShellPageProps } from "./components/ui/shell-page";
export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
} from "./components/ui/select";
export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "./components/ui/table";
export { Label } from "./components/ui/label";
export { FormField, type FormFieldProps } from "./components/ui/form-field";
export { Field, type FieldProps } from "./components/ui/field";
export { Checkbox, type CheckboxProps } from "./components/ui/checkbox";
export { Radio, type RadioProps } from "./components/ui/radio";
export {
  Callout,
  calloutVariants,
  type CalloutIntent,
  type CalloutProps,
} from "./components/ui/callout";
export {
  FormStatus,
  type FormStatusProps,
} from "./components/ui/form-status";
export {
  Tile,
  tileVariants,
  type TileDirection,
  type TileProps,
} from "./components/ui/tile";
export {
  SectionLabel,
  type SectionLabelProps,
} from "./components/ui/section-label";
export {
  formatShortDate,
  formatDayMonth,
  formatDateTime,
  urgencyBadgeIntent,
  type UrgencyBadgeBand,
  type UrgencyBadgeIntent,
} from "./lib/format";
export { Textarea, type TextareaProps } from "./components/ui/textarea";
export {
  Badge,
  badgeVariants,
  type BadgeProps,
} from "./components/ui/badge";
export {
  NativeSelect,
  type NativeSelectProps,
} from "./components/ui/native-select";
export {
  TrustSignal,
  type TrustSignalProps,
} from "./components/ui/trust-signal";
export {
  DisclosureCard,
  type DisclosureCardProps,
  type DisclosureAudience,
} from "./components/ui/disclosure-card";
export {
  Heading,
  Body,
  Caption,
  Micro,
  Eyebrow,
  TextLabel,
  type HeadingLevel,
  type HeadingProps,
  type BodyProps,
  type CaptionProps,
  type MicroProps,
  type EyebrowProps,
  type TextLabelProps,
} from "./components/ui/typography";
export { ActionPair, type ActionPairProps } from "./components/ui/action-pair";
export {
  Stat,
  type StatLinkComponent,
  type StatProps,
  type StatTone,
} from "./components/ui/stat";
export {
  ChecksPanel,
  type CheckItem,
  type ChecksPanelProps,
} from "./components/ui/checks-panel";
export {
  Steps,
  type StepItem,
  type StepsProps,
} from "./components/ui/steps";
export { EmptyState, type EmptyStateProps } from "./components/ui/empty-state";
export { Skeleton, type SkeletonProps } from "./components/ui/skeleton";
export {
  RowFrame,
  type RowFrameProps,
  type RowLinkComponent,
  type RowStatus,
} from "./components/ui/row-frame";
export { RowList } from "./components/ui/row-list";
export {
  TrackBoardRow,
  type TrackBoardRowProps,
  type Acuity,
} from "./components/ui/track-board-row";
export {
  CareGapCard,
  type CareGapCardProps,
  type CareGapStatus,
} from "./components/ui/care-gap-card";
export {
  HeaderTabs,
  pathnameMatches,
  type HeaderTabsProps,
} from "./components/ui/header-tabs";
export {
  StudentHeaderBar,
  type StudentHeaderBarProps,
} from "./components/ui/student-header-bar";
export {
  VitalsTrendStrip,
  tryNumber,
  type VitalsTrendStripProps,
  type TrendPoint,
  type TrendStatus,
} from "./components/ui/vitals-trend-strip";
export {
  ProblemList,
  type ProblemListProps,
  type ProblemListItem,
  type ProblemStatus,
} from "./components/ui/problem-list";
export {
  OutstandingOrdersPanel,
  type OutstandingOrdersPanelProps,
  type OrderItem,
  type OrderStatus,
} from "./components/ui/outstanding-orders-panel";
export {
  PrCreationShell,
  ReviewerCard,
  type PrCreationShellProps,
  type ReviewerCardProps,
} from "./components/ui/pr-creation-shell";
export {
  PrReviewersList,
  type PrReviewersListProps,
  type ReviewerRow,
  type ReviewerStatus,
} from "./components/ui/pr-reviewers-list";
export {
  JustificationTrail,
  type JustificationTrailProps,
} from "./components/ui/justification-trail";
export {
  ActionRow,
  type ActionRowProps,
  type ActionRowTone,
} from "./components/ui/action-row";
export {
  EntityLookupRow,
  type EntityLookupRowProps,
} from "./components/ui/entity-lookup-row";
export {
  PrintArticle,
  PrintHeader,
  PrintSection,
  SignatureBlock,
  type PrintArticleProps,
  type PrintHeaderProps,
  type PrintSectionProps,
  type SignatureBlockProps,
} from "./components/ui/print-article";
export {
  Sparkline,
  type SparklineProps,
  type SparklinePoint,
} from "./components/ui/sparkline";
export {
  SavedIndicator,
  type SavedIndicatorProps,
  type SavedIndicatorVariant,
} from "./saved-indicator";
export { EmptyRow, type EmptyRowProps } from "./empty-row";

// Deadline triage cockpit — shared statutory-clock grid + digest. One
// primitive serves admin / case-manager / specialist / teacher landings;
// per-persona variance lives at the call site via `cols`, `ariaLabel`,
// and the cell data the page derives.
export {
  DeadlineTriageStrip,
  VolumeDigest,
  type CellIntent,
  type DeadlineCellInput,
  type DeadlineTriageStripProps,
  type VolumeDigestProps,
} from "./deadline-triage";

// Messaging primitives — visual chrome for the action-needed feed
// surface. Lifted from prototypes/iep-messaging/ per the messaging
// spec §8. Pure presentational primitives; no fixture imports.
export {
  AudiencePill,
  BucketHeader,
  CountdownChip,
  FeedRow,
  KindChip,
  PinnedConversations,
  RecentActivity,
  ThreadJustification,
  UpcomingStrip,
  BUCKET_ORDER,
  BUCKET_LABELS,
  bucketLabel,
  type AudiencePillProps,
  type BucketHeaderProps,
  type CountdownChipProps,
  type FeedRowProps,
  type KindChipProps,
  type PinnedConversationsProps,
  type RecentActivityProps,
  type ThreadJustificationProps,
  type UpcomingStripProps,
  type ActivityEntry,
  type EventBucket,
  type EventFeedRow,
  type FeedActionVerb,
  type FeedBucket,
  type FeedRowItem,
  type MessagingBucket,
  type MessagingFeedRow,
  type PinnedThread,
  type StudentRef,
  type ThreadAudience,
  type UpcomingItem,
} from "./messaging";
