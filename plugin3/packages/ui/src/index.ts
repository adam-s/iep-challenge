/**
 * @keystone/ui — the public barrel, grouped by LAYER (the layer model from
 * temp/design/frontend-foundation.md, made physical in the folder tree):
 *
 *   lib/         shared contracts (Tone, IconComponent)
 *   typography/  Eyebrow · Heading · Text · PageHeader        (ours)
 *   layout/      PageLayout · Grid                            (ours)
 *   atoms/       composed domain atoms                        (ours)
 *   organisms/   composed domain organisms                    (ours)
 *   components/  vendored shadcn + Kibo — ADOPTED, never restyled
 *
 * Import tokens.css once at the app root: `import "@keystone/ui/tokens.css"`.
 */

// ── Foundation — shared contracts (every atom narrows from these) ──
export { type Tone } from "./lib/tone.js";
export { type IconComponent } from "./lib/icon.js";

// ── Ours — typography ──
export { Eyebrow, Heading, Text, PageHeader } from "./typography/typography.js";

// ── Ours — layout ──
export { PageLayout, type PageLayoutVariant } from "./layout/page-layout.js";
export { Grid, GridColumn, type GridProps, type GridColumnProps, type GridSpan } from "./layout/grid.js";

// ── Ours — atoms (composed FROM vendored primitives + tokens) ──
export { StatusPill, type StatusTone } from "./atoms/status-pill.js";
export { DeadlinePill, type DeadlineTone } from "./atoms/deadline-pill.js";
export { StatCard, type StatTone } from "./atoms/stat-card.js";
export { Section, SectionLabel } from "./atoms/section.js";
export { Field } from "./atoms/field.js";
export { FieldRow, ToggleRow } from "./atoms/setting-row.js";
export { KeyValueRow } from "./atoms/key-value.js";
export { Callout, type CalloutTone } from "./atoms/callout.js";
export { Timestamp } from "./atoms/timestamp.js";
export { AvatarStack } from "./atoms/avatar-stack.js";

// ── Ours — organisms ──
export { FormDialog } from "./organisms/form-dialog.js";
export { ScrollTable } from "./organisms/scroll-table.js";
export { Pager } from "./organisms/pager.js";
export { StateTimeline, type StateTimelineNode, type TimelineStatus } from "./organisms/state-timeline.js";
export {
  WorkflowRail,
  type WorkflowStep,
  type WorkflowStepKind,
  type WorkflowBranch,
  type WorkflowNextAction,
} from "./organisms/workflow-rail.js";

// ══ Vendored — shadcn primitives (adopted, internals never restyled) ══
export { Button, buttonVariants } from "./components/ui/button.js";
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "./components/ui/card.js";
export { Badge, badgeVariants } from "./components/ui/badge.js";
export {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./components/ui/table.js";
export { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs.js";
export {
  NavigationMenu,
  NavigationMenuList,
  NavigationMenuItem,
  NavigationMenuContent,
  NavigationMenuTrigger,
  NavigationMenuLink,
  NavigationMenuIndicator,
  NavigationMenuViewport,
  navigationMenuTriggerStyle,
} from "./components/ui/navigation-menu.js";
export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "./components/ui/select.js";
export { Input } from "./components/ui/input.js";
export { Avatar, AvatarImage, AvatarFallback } from "./components/ui/avatar.js";
export { Separator } from "./components/ui/separator.js";
export { Progress } from "./components/ui/progress.js";
export { Textarea } from "./components/ui/textarea.js";
export { Checkbox } from "./components/ui/checkbox.js";
export { Collapsible, CollapsibleTrigger, CollapsibleContent } from "./components/ui/collapsible.js";
// Tier 1 — app-wide infrastructure (async · feedback · overlays · empty states).
export { Skeleton } from "./components/ui/skeleton.js";
export { Spinner } from "./components/ui/spinner.js";
export { Toaster } from "./components/ui/sonner.js";
export { toast } from "sonner";
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "./components/ui/tooltip.js";
export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor } from "./components/ui/popover.js";
export { HoverCard, HoverCardTrigger, HoverCardContent } from "./components/ui/hover-card.js";
export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "./components/ui/dialog.js";
export {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "./components/ui/alert-dialog.js";
export {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "./components/ui/empty.js";
// Tier 2 — forms & interaction.
export { Label } from "./components/ui/label.js";
export { RadioGroup, RadioGroupItem } from "./components/ui/radio-group.js";
export { Switch } from "./components/ui/switch.js";
export { Toggle, toggleVariants } from "./components/ui/toggle.js";
export { ToggleGroup, ToggleGroupItem } from "./components/ui/toggle-group.js";
export { ScrollArea, ScrollBar } from "./components/ui/scroll-area.js";
export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
} from "./components/ui/breadcrumb.js";
export {
  Pagination,
  PaginationContent,
  PaginationLink,
  PaginationItem,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
} from "./components/ui/pagination.js";
export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
} from "./components/ui/command.js";
export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "./components/ui/dropdown-menu.js";
export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "./components/ui/sheet.js";
// Tier 3 — IEP product organisms (date/calendar).
export { Calendar } from "./components/ui/calendar.js";
export { DatePicker } from "./components/ui/date-picker.js";

// ══ Vendored — Kibo components (under components/kibo, internals untouched) ══
export {
  Pill,
  PillAvatar,
  PillButton,
  PillStatus,
  PillIndicator,
  PillDelta,
  PillIcon,
  PillAvatarGroup,
  type PillProps,
} from "./components/kibo/pill.js";
export {
  Snippet,
  SnippetHeader,
  SnippetCopyButton,
  SnippetTabsList,
  SnippetTabsTrigger,
  SnippetTabsContent,
} from "./components/kibo/snippet.js";
export {
  TreeProvider,
  TreeView,
  TreeNode,
  TreeNodeTrigger,
  TreeNodeContent,
  TreeExpander,
  TreeIcon,
  TreeLabel,
} from "./components/kibo/tree.js";
export {
  CodeBlock,
  CodeBlockHeader,
  CodeBlockFiles,
  CodeBlockFilename,
  CodeBlockSelect,
  CodeBlockSelectTrigger,
  CodeBlockSelectValue,
  CodeBlockSelectContent,
  CodeBlockSelectItem,
  CodeBlockCopyButton,
  CodeBlockBody,
  CodeBlockItem,
  CodeBlockContent,
  type BundledLanguage,
} from "./components/kibo/code-block.js";
export {
  Banner,
  BannerIcon,
  BannerTitle,
  BannerAction,
  BannerClose,
} from "./components/kibo/banner.js";
export {
  Combobox,
  ComboboxTrigger,
  ComboboxContent,
  ComboboxInput,
  ComboboxList,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxItem,
  ComboboxSeparator,
  ComboboxCreateNew,
} from "./components/kibo/combobox.js";
export {
  TableProvider as DataTableProvider,
  TableHeaderGroup as DataTableHeaderGroup,
  TableHead as DataTableHead,
  TableHeader as DataTableHeader,
  TableColumnHeader as DataTableColumnHeader,
  TableBody as DataTableBody,
  TableRow as DataTableRow,
  TableCell as DataTableCell,
  type ColumnDef,
} from "./components/kibo/data-table.js";
