/**
 * TEMP — GitHub-lab. A gallery that rebuilds every component found in the
 * captured GitHub PR pages (temp/github/) from **Kibo** elements + style,
 * adopting Kibo wholesale and going custom only as a careful last resort
 * (kept Kibo-shaped). Each entry renders next to a note pointing at its
 * source-of-truth capture so the match can be eyeballed.
 *
 * Built ONE component at a time, verified before the next (frontend-build-pace).
 * Reachable at /lab-github via the Experiments nav. Throwaway — delete when the
 * real surfaces have absorbed what we learn here.
 */
import {
  AtSign,
  Bold,
  Bot,
  Circle,
  CheckCircle2,
  ChevronDown,
  Code2,
  CornerUpRight,
  Eye,
  GitBranch,
  GitCommit,
  GitMerge,
  GitPullRequest,
  Heading as HeadingIcon,
  Inbox,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  MessageSquare,
  Milestone,
  MinusCircle,
  MoreHorizontal,
  Paperclip,
  Reply,
  Settings,
  Smile,
  Tag,
  UserPlus,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarStack,
  Badge,
  Banner,
  BannerTitle,
  Button,
  Card,
  Checkbox,
  Grid,
  GridColumn,
  Separator,
  Progress,
  Textarea,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Pill,
  PillAvatar,
  PillButton,
  PillIndicator,
  SnippetCopyButton,
  CodeBlock,
  CodeBlockHeader,
  CodeBlockFiles,
  CodeBlockFilename,
  CodeBlockCopyButton,
  CodeBlockBody,
  CodeBlockItem,
  CodeBlockContent,
  type BundledLanguage,
  TreeProvider,
  TreeView,
  TreeNode,
  TreeNodeTrigger,
  TreeNodeContent,
  TreeExpander,
  TreeIcon,
  TreeLabel,
  // Tier 1-3 additions
  Skeleton,
  Spinner,
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
  Label,
  RadioGroup,
  RadioGroupItem,
  Switch,
  ToggleGroup,
  ToggleGroupItem,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  Calendar,
  DatePicker,
  Combobox,
  ComboboxTrigger,
  ComboboxContent,
  ComboboxInput,
  ComboboxList,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxItem,
  Toaster,
  toast,
  HoverCard,
  HoverCardTrigger,
  HoverCardContent,
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  ScrollArea,
  DataTableProvider,
  DataTableHeader,
  DataTableHeaderGroup,
  DataTableHead,
  DataTableBody,
  DataTableRow,
  DataTableCell,
  DataTableColumnHeader,
  type ColumnDef,
  // Catalog — remaining primitives
  Eyebrow,
  Heading as DSHeading,
  Text,
  PageHeader,
  Input,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  StatusPill,
  DeadlinePill,
  Toggle,
  PillStatus,
  PillDelta,
  PillAvatarGroup,
  Snippet,
  SnippetHeader,
  SnippetTabsList,
  SnippetTabsTrigger,
  SnippetTabsContent,
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@keystone/ui";

/**
 * CheckStatus — GitHub CI check state. A CAREFUL CUSTOM (no Kibo equivalent —
 * Kibo `status` is a color-only pulsing dot; the project requires state to be
 * legible beyond colour). Each state gets a DISTINCT icon SHAPE + colour +
 * label, so it reads for colorblind users. Colours are Tailwind-palette
 * (Kibo's own convention), not raw hex.
 */
type CiState = "success" | "failure" | "pending" | "neutral";
const CI: Record<CiState, { readonly icon: LucideIcon; readonly cls: string; readonly label: string }> = {
  success: { icon: CheckCircle2, cls: "text-emerald-600", label: "Passed" },
  failure: { icon: XCircle, cls: "text-rose-600", label: "Failed" },
  pending: { icon: Circle, cls: "fill-amber-400 text-amber-500", label: "Pending" },
  neutral: { icon: MinusCircle, cls: "text-muted-foreground", label: "Skipped" },
};
function CheckStatus(props: { readonly state: CiState; readonly count?: string }) {
  const c = CI[props.state];
  const Icon = c.icon;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Icon className={`size-4 ${c.cls}`} aria-hidden />
      <span className="text-foreground">{c.label}</span>
      {props.count ? <span className="text-xs text-muted-foreground">{props.count}</span> : null}
    </span>
  );
}

/**
 * TimeAgo — GitHub's "3 hours ago" timestamp. A CAREFUL CUSTOM: Kibo's
 * `relative-time` is a multi-timezone CLOCK, not a humanized duration, so there
 * is no Kibo equivalent. Pure `Intl.RelativeTimeFormat`; renders a semantic
 * <time> with the absolute date as a hover title (GitHub's exact pattern).
 */
const TIME_UNITS: ReadonlyArray<readonly [Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
  ["second", 1],
];
function formatTimeAgo(date: Date, now: Date): string {
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const secs = Math.round((date.getTime() - now.getTime()) / 1000);
  for (const [unit, perUnit] of TIME_UNITS) {
    if (Math.abs(secs) >= perUnit || unit === "second") {
      return rtf.format(Math.round(secs / perUnit), unit);
    }
  }
  return "";
}
function TimeAgo(props: { readonly date: Date }) {
  return (
    <time dateTime={props.date.toISOString()} title={props.date.toLocaleString()} className="text-muted-foreground">
      {formatTimeAgo(props.date, new Date())}
    </time>
  );
}

/** KebabMenu — the ⋯ comment-actions menu (shadcn DropdownMenu). */
function KebabMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground">
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem>Quote reply</DropdownMenuItem>
        <DropdownMenuItem>Copy link</DropdownMenuItem>
        <DropdownMenuItem>Edit</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** ReactionButton — the 🙂 add-reaction picker (shadcn DropdownMenu of emoji). */
const REACTIONS = ["👍", "👎", "😄", "🎉", "😕", "❤️", "🚀", "👀"];
function ReactionButton() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground">
          <Smile className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="flex min-w-0 gap-0.5 p-1">
        {REACTIONS.map((e) => (
          <DropdownMenuItem key={e} className="cursor-pointer px-1.5 py-1 text-base">
            {e}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * CommentCard — GitHub's timeline comment. The first MOLECULE: a shadcn Card
 * panel composing the atoms we've built — Avatar + author + TimeAgo + a role
 * Pill in a tinted header strip, body below, with the reaction + kebab actions.
 * No restyle: Card is the panel; the header strip + body are content inside it.
 */
function CommentCard(props: {
  readonly initials: string;
  readonly author: string;
  readonly when: Date;
  readonly role?: string;
  readonly children: React.ReactNode;
}) {
  return (
    <Card className="w-full overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2.5">
        <Avatar className="size-6">
          <AvatarFallback className="text-xs">{props.initials}</AvatarFallback>
        </Avatar>
        <span className="text-sm font-semibold text-foreground">{props.author}</span>
        <span className="text-sm text-muted-foreground">commented</span>
        <TimeAgo date={props.when} />
        <div className="ml-auto flex items-center gap-1">
          {props.role ? (
            <Pill variant="outline" className="px-2 py-0.5 text-xs">
              {props.role}
            </Pill>
          ) : null}
          <ReactionButton />
          <KebabMenu />
        </div>
      </div>
      <div className="px-4 py-3 text-sm text-foreground">{props.children}</div>
    </Card>
  );
}

/** SidebarSection — a GitHub right-rail section: label + gear menu + content. */
function SidebarSection(props: {
  readonly title: string;
  readonly gear?: boolean;
  readonly children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2 py-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground">{props.title}</span>
        {props.gear === false ? null : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-6 text-muted-foreground">
                <Settings className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Edit {props.title.toLowerCase()}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {props.children}
    </div>
  );
}

/** ReviewerRow — avatar + name + review-state icon (the §300.321 roster atom). */
type ReviewState = "approved" | "commented" | "changes" | "pending";
function ReviewerRow(props: { readonly initials: string; readonly name: string; readonly state: ReviewState }) {
  const icon: Record<ReviewState, React.ReactNode> = {
    approved: <CheckCircle2 className="size-4 text-emerald-600" aria-label="approved" />,
    commented: <MessageSquare className="size-4 text-muted-foreground" aria-label="commented" />,
    changes: <XCircle className="size-4 text-rose-600" aria-label="changes requested" />,
    pending: <Circle className="size-4 fill-amber-400 text-amber-500" aria-label="pending" />,
  };
  return (
    <div className="flex items-center gap-2">
      <Avatar className="size-5">
        <AvatarFallback className="text-xs">{props.initials}</AvatarFallback>
      </Avatar>
      <span className="text-sm text-foreground">{props.name}</span>
      <span className="ml-auto">{icon[props.state]}</span>
    </div>
  );
}

/** SidebarRail — GitHub's PR metadata rail, sections divided by shadcn Separator. */
function SidebarRail() {
  return (
    <div className="w-64 rounded-md border px-4">
      <SidebarSection title="Reviewers">
        <div className="grid gap-2">
          <ReviewerRow initials="CP" name="Copilot" state="commented" />
          <ReviewerRow initials="BB" name="benibenj" state="approved" />
        </div>
      </SidebarSection>
      <Separator />
      <SidebarSection title="Assignees">
        <div className="flex items-center gap-2">
          <Avatar className="size-5">
            <AvatarFallback className="text-xs">DM</AvatarFallback>
          </Avatar>
          <span className="text-sm text-foreground">dmitrivMS</span>
        </div>
      </SidebarSection>
      <Separator />
      <SidebarSection title="Labels">
        <div className="flex flex-wrap gap-1.5">
          <Pill variant="outline" className="px-2 py-0.5 text-xs">
            <PillIndicator variant="info" />
            perf
          </Pill>
        </div>
      </SidebarSection>
      <Separator />
      <SidebarSection title="Projects">
        <span className="text-sm text-muted-foreground">None yet</span>
      </SidebarSection>
      <Separator />
      <SidebarSection title="Milestone">
        <div className="grid gap-1.5">
          <Progress value={82} />
          <span className="text-sm text-foreground">1.123.0</span>
        </div>
      </SidebarSection>
      <Separator />
      <SidebarSection title="Development" gear={false}>
        <p className="text-sm text-muted-foreground">
          Successfully merging this pull request may close these issues.
        </p>
        <span className="text-sm text-muted-foreground">None yet</span>
      </SidebarSection>
    </div>
  );
}

/**
 * TimelineRail / TimelineRow — GitHub's conversation timeline. The flagged
 * CUSTOM (no Kibo equivalent): a vertical connector line with node dots
 * threading events + comment cards. The line sits behind the nodes; each node's
 * `ring-background` punches it out. Rows compose our atoms/molecules.
 */
function TimelineRail(props: { readonly children: React.ReactNode }) {
  return (
    <ol className="relative grid w-full gap-4">
      <span aria-hidden className="absolute bottom-3 left-4 top-3 w-px -translate-x-1/2 bg-border" />
      {props.children}
    </ol>
  );
}
function TimelineRow(props: {
  readonly icon: LucideIcon;
  readonly iconCls?: string;
  readonly children: React.ReactNode;
}) {
  const Icon = props.icon;
  return (
    <li className="relative flex items-start gap-3">
      <span
        className={`z-10 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-4 ring-background ${props.iconCls ?? ""}`}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 pt-1">{props.children}</div>
    </li>
  );
}

/** A changed-files tree (changes page), rendered recursively through Kibo's
 *  Tree. The API threads level/isLast/parentPath per node, so we walk the data. */
type FileNode = { readonly id: string; readonly name: string; readonly children?: readonly FileNode[] };
function renderFileNodes(nodes: readonly FileNode[], level: number, parentPath: readonly boolean[]) {
  return nodes.map((n, i) => {
    const isLast = i === nodes.length - 1;
    const hasChildren = Boolean(n.children?.length);
    return (
      <TreeNode key={n.id} nodeId={n.id} level={level} isLast={isLast} parentPath={[...parentPath]}>
        <TreeNodeTrigger>
          <TreeExpander hasChildren={hasChildren} />
          <TreeIcon hasChildren={hasChildren} />
          <TreeLabel>{n.name}</TreeLabel>
        </TreeNodeTrigger>
        {hasChildren ? (
          <TreeNodeContent hasChildren>
            {renderFileNodes(n.children ?? [], level + 1, [...parentPath, isLast])}
          </TreeNodeContent>
        ) : null}
      </TreeNode>
    );
  });
}

const SAMPLE_TS = `export function dispose(): void {
  for (const handle of this._timers) {
    clearTimeout(handle);
  }
  this._timers.clear();
}`;

// Diff via Shiki's [!code ++/--] notation (transformerNotationDiff) — added
// lines get an emerald background+bar, removed lines rose. A unified diff.
const DIFF_TS = `export function dispose(): void {
  this._timers.forEach(clearTimeout); // [!code --]
  for (const handle of this._timers) { // [!code ++]
    clearTimeout(handle); // [!code ++]
  } // [!code ++]
  this._timers.clear();
}`;

/** Ref — GitHub's monospace branch/SHA token (the "branch-ref pill", a tiny
 *  custom: a mono token on a muted surface; the last-resort kind kept minimal). */
function Ref(props: { readonly children: React.ReactNode }) {
  return (
    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{props.children}</code>
  );
}

/** PrHeader — GitHub's PR title block + sub-tab nav. Composes Pill (state) +
 *  Ref (branch tokens) + Tabs/Badge (sub-nav with counts). We adopt shadcn's
 *  segmented Tabs (GitHub uses underline tabs) — feel over pixels. */
function PrHeader() {
  return (
    <div className="grid w-full gap-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-2xl font-semibold text-foreground">Clear timeouts/intervals on dispose in extensions</h2>
          <span className="text-2xl font-light text-muted-foreground">#319125</span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="shrink-0 gap-1">
              <Code2 className="size-3.5" />
              Code
              <ChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Clone</DropdownMenuItem>
            <DropdownMenuItem>Open with Codespaces</DropdownMenuItem>
            <DropdownMenuItem>Download ZIP</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Pill variant="default" className="gap-1.5">
          <GitMerge className="size-3.5" />
          Merged
        </Pill>
        <span>
          <span className="font-medium text-foreground">dmitrivMS</span> merged 6 commits into <Ref>main</Ref> from{" "}
          <Ref>dev/dmitriv/perf-timers-chat</Ref> <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
        </span>
      </div>
      <div className="flex items-center justify-between border-b pb-px">
        <Tabs defaultValue="conversation">
          <TabsList>
            <TabsTrigger value="conversation" className="gap-1.5">
              Conversation <Badge variant="secondary">9</Badge>
            </TabsTrigger>
            <TabsTrigger value="commits" className="gap-1.5">
              Commits <Badge variant="secondary">6</Badge>
            </TabsTrigger>
            <TabsTrigger value="checks" className="gap-1.5">
              Checks <Badge variant="secondary">25</Badge>
            </TabsTrigger>
            <TabsTrigger value="files" className="gap-1.5">
              Files changed <Badge variant="secondary">8</Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <span className="flex items-center gap-2 font-mono text-xs">
          <span className="text-emerald-600">+38</span>
          <span className="text-rose-600">−7</span>
          {/* diffstat squares (custom): proportion of additions vs deletions */}
          <span className="ml-1 flex gap-0.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={`size-2 rounded-xs ${i < 4 ? "bg-emerald-500" : "bg-rose-500"}`} />
            ))}
          </span>
        </span>
      </div>
    </div>
  );
}

/** One section: a labelled component + the GitHub capture it mirrors. */
function Entry(props: {
  readonly title: string;
  /** Which capture this mirrors, e.g. "01-conversation". */
  readonly source: string;
  readonly children: React.ReactNode;
}) {
  return (
    <section className="grid gap-2">
      <div className="flex items-baseline gap-2">
        <h2 className="text-sm font-semibold text-foreground">{props.title}</h2>
        <span className="text-xs text-muted-foreground">
          temp/github/{props.source}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-md border bg-card p-4">
        {props.children}
      </div>
    </section>
  );
}

/** CommitRow — a commits-page row (AvatarStack + message + status + SHA chip). */
function CommitRow(props: {
  readonly initials: string;
  readonly author: string;
  readonly message: string;
  readonly sha: string;
  readonly when: Date;
  readonly state?: CiState;
  readonly verified?: boolean;
  readonly last?: boolean;
}) {
  return (
    <div className={`flex items-center gap-3 px-4 py-2.5 ${props.last ? "" : "border-b"}`}>
      <AvatarStack people={[{ initials: props.initials }]} max={1} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{props.message}</p>
        <p className="text-xs text-muted-foreground">
          <span className="font-medium">{props.author}</span> committed <TimeAgo date={props.when} />
        </p>
      </div>
      {props.verified ? (
        <Badge variant="outline" className="text-emerald-700">
          Verified
        </Badge>
      ) : null}
      {props.state ? <CheckStatus state={props.state} count="25 / 25" /> : null}
      <span className="group flex items-center gap-1 rounded-md border bg-card px-2 py-1">
        <code className="font-mono text-xs text-muted-foreground">{props.sha}</code>
        <SnippetCopyButton value={props.sha} className="size-6" />
        <Button variant="ghost" size="icon" className="size-6">
          <Code2 className="size-3.5" />
        </Button>
      </span>
    </div>
  );
}

/** ChecksTree — the checks-page left rail: suites → checks (Kibo Tree + status icons). */
function ChecksTree() {
  return (
    <TreeProvider showLines={false} defaultExpandedIds={["vsce"]} className="w-full">
      <TreeView className="p-1">
        <TreeNode nodeId="policy" level={0}>
          <TreeNodeTrigger>
            <TreeExpander hasChildren />
            <TreeIcon hasChildren icon={<CheckCircle2 className="size-4 text-emerald-600" />} />
            <TreeLabel>Microsoft GitHub Policy Service</TreeLabel>
          </TreeNodeTrigger>
        </TreeNode>
        <TreeNode nodeId="vsce" level={0}>
          <TreeNodeTrigger>
            <TreeExpander hasChildren />
            <TreeIcon hasChildren icon={<CheckCircle2 className="size-4 text-emerald-600" />} />
            <TreeLabel>VS Code Engineering</TreeLabel>
          </TreeNodeTrigger>
          <TreeNodeContent hasChildren>
            {(
              [
                ["c1", "Community PR Approvals", "success", 0],
                ["c2", "Dependencies Check", "success", 0],
                ["c3", "Prevent engineering system changes", "failure", 7],
                ["c4", "chat-lib tests", "pending", 1],
              ] as const
            ).map(([id, label, state, comments], i, arr) => (
              <TreeNode key={id} nodeId={id} level={1} isLast={i === arr.length - 1} parentPath={[false]}>
                <TreeNodeTrigger>
                  <TreeExpander />
                  <TreeIcon
                    icon={
                      state === "success" ? (
                        <CheckCircle2 className="size-4 text-emerald-600" />
                      ) : state === "failure" ? (
                        <XCircle className="size-4 text-rose-600" />
                      ) : (
                        <Circle className="size-4 fill-amber-400 text-amber-500" />
                      )
                    }
                  />
                  <TreeLabel>{label}</TreeLabel>
                  {comments > 0 ? (
                    <Badge variant="secondary" className="ml-auto gap-1 px-1.5 py-0 text-xs">
                      <MessageSquare className="size-3" />
                      {comments}
                    </Badge>
                  ) : null}
                </TreeNodeTrigger>
              </TreeNode>
            ))}
          </TreeNodeContent>
        </TreeNode>
      </TreeView>
    </TreeProvider>
  );
}

/** CheckDetail — the checks-page right pane for the selected check. */
function CheckDetail() {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <CheckStatus state="success" />
        <span className="text-sm text-muted-foreground">
          VS Code Engineering / Community PR Approvals succeeded <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} /> in
          1s
        </span>
      </div>
      <Separator />
      <h3 className="text-base font-semibold text-foreground">Not a community PR</h3>
      <p className="text-sm text-muted-foreground">PR created by a collaborator.</p>
      <a className="flex items-center gap-1 text-sm text-primary hover:underline">
        <CornerUpRight className="size-3.5" />
        View more details on VS Code Engineering
      </a>
    </div>
  );
}

/** FileDiffCard — a changes-page file: CodeBlock panel + header (path · stat ·
 *  collapse · Viewed · ⋯) with the diff body in a Collapsible. */
function FileDiffCard(props: {
  readonly path: string;
  readonly add: number;
  readonly del: number;
  readonly code: string;
  readonly lang: string;
  readonly defaultOpen?: boolean;
}) {
  return (
    <CodeBlock data={[{ language: props.lang, filename: props.path, code: props.code }]} defaultValue={props.lang}>
      <Collapsible defaultOpen={props.defaultOpen ?? true}>
        <CodeBlockHeader className="gap-2">
          <CollapsibleTrigger className="group">
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90" />
          </CollapsibleTrigger>
          <code className="font-mono text-xs text-foreground">{props.path}</code>
          <span className="flex items-center gap-1.5 font-mono text-xs">
            <span className="text-emerald-600">+{props.add}</span>
            <span className="text-rose-600">−{props.del}</span>
          </span>
          <div className="ml-auto flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Checkbox />
              Viewed
            </label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7 text-muted-foreground">
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem>View file</DropdownMenuItem>
                <DropdownMenuItem>Copy path</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CodeBlockHeader>
        <CollapsibleContent>
          <CodeBlockBody>
            {(item) => (
              <CodeBlockItem key={item.language} value={item.language} lineNumbers>
                <CodeBlockContent language={item.language as BundledLanguage}>{item.code}</CodeBlockContent>
              </CodeBlockItem>
            )}
          </CodeBlockBody>
        </CollapsibleContent>
      </Collapsible>
    </CodeBlock>
  );
}

const DIFF_PKG = `{
  "dependencies": {
    "lodash": "^4.17.20", // [!code --]
    "lodash": "^4.17.21" // [!code ++]
  }
}`;

/** CommentComposer — the "Add a comment" box (Tabs + markdown toolbar + Textarea). */
function CommentComposer() {
  return (
    <Card className="w-full overflow-hidden">
      <Tabs defaultValue="write">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 pt-2">
          <TabsList>
            <TabsTrigger value="write">Write</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-0.5 pb-1">
            {[HeadingIcon, Bold, Italic, Link2, Code2, ListOrdered, List, ListChecks, AtSign, Reply, Paperclip].map(
              (Icon, i) => (
                <Button key={i} variant="ghost" size="icon" className="size-7 text-muted-foreground">
                  <Icon className="size-4" />
                </Button>
              ),
            )}
          </div>
        </div>
        <TabsContent value="write" className="p-3">
          <Textarea placeholder="Add your comment here…" className="min-h-28" />
        </TabsContent>
        <TabsContent value="preview" className="p-3">
          <p className="text-sm text-muted-foreground">Nothing to preview.</p>
        </TabsContent>
      </Tabs>
      <div className="flex items-center justify-between border-t px-3 py-2">
        <span className="text-xs text-muted-foreground">Markdown is supported · Paste, drop, or click to add files</span>
        <Button size="sm">Comment</Button>
      </div>
    </Card>
  );
}

/** CaseDataTable — Kibo data-table (TanStack + jotai sorting) over a tiny
 *  caseload. Sortable headers (click Student / Next deadline). */
type CaseRow = { readonly student: string; readonly head: string; readonly deadline: string };
const CASE_COLUMNS: ColumnDef<CaseRow>[] = [
  {
    accessorKey: "student",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Student" />,
    cell: ({ row }) => <span className="font-medium text-foreground">{row.getValue<string>("student")}</span>,
  },
  {
    accessorKey: "head",
    header: "HEAD",
    cell: ({ row }) => <span className="text-muted-foreground">{row.getValue<string>("head")}</span>,
  },
  {
    accessorKey: "deadline",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Next deadline" />,
    cell: ({ row }) => <span className="text-muted-foreground">{row.getValue<string>("deadline")}</span>,
  },
];
const CASE_DATA: CaseRow[] = [
  { student: "Avery Martinez", head: "In force", deadline: "Annual overdue 3d" },
  { student: "Sam Carter", head: "No active IEP", deadline: "Eligibility overdue" },
  { student: "Riley Kim", head: "In force", deadline: "MDR due 7d" },
];
function CaseDataTable() {
  return (
    <div className="w-full overflow-hidden rounded-md border">
      <DataTableProvider columns={CASE_COLUMNS} data={CASE_DATA}>
        <DataTableHeader>
          {({ headerGroup }) => (
            <DataTableHeaderGroup key={headerGroup.id} headerGroup={headerGroup}>
              {({ header }) => <DataTableHead key={header.id} header={header} />}
            </DataTableHeaderGroup>
          )}
        </DataTableHeader>
        <DataTableBody>
          {({ row }) => (
            <DataTableRow key={row.id} row={row}>
              {({ cell }) => <DataTableCell key={cell.id} cell={cell} />}
            </DataTableRow>
          )}
        </DataTableBody>
      </DataTableProvider>
    </div>
  );
}

export function LabGithubPage() {
  return (
    <div className="grid max-w-6xl gap-6">
      <Toaster />

      <header className="grid gap-1">
        <h1 className="text-xl font-semibold text-foreground">GitHub-lab</h1>
        <p className="text-sm text-muted-foreground">
          Every component from the captured GitHub PR pages, rebuilt from Kibo.
          Components land here one at a time, each verified against its capture.
        </p>
      </header>

      {/* Components get added below, one Entry at a time. */}

      {/* PR header block + sub-tab nav (composition of Pill + Ref + Tabs/Badge). */}
      <Entry title="PR header + sub-tab nav" source="01-conversation">
        <PrHeader />
      </Entry>

      {/* Right metadata rail: Reviewers/Assignees/Labels/Projects/Milestone/Development.
          Closes the shadcn gaps: Separator (dividers), Progress (milestone),
          DropdownMenu (section gears). Reviewer row = the §300.321 roster atom. */}
      <Entry title="Right metadata rail (shadcn Separator · Progress · DropdownMenu)" source="01-conversation">
        <SidebarRail />
      </Entry>

      {/* Kibo Pill → GitHub chips: PR state, role badge, labels, reviewer pills.
          We match the chip's ROLE via our tokens, not GitHub's exact purple. */}
      <Entry title="Pill — chips (Kibo)" source="01-conversation">
        {/* PR / issue state */}
        <Pill variant="default">
          <GitMerge className="size-3" />
          Merged
        </Pill>
        <Pill variant="outline">
          <GitPullRequest className="size-3" />
          Open
        </Pill>

        {/* role / author badge */}
        <Pill variant="secondary">Contributor</Pill>

        {/* label with a colour dot */}
        <Pill variant="outline">
          <PillIndicator variant="info" />
          enhancement
        </Pill>
        <Pill variant="outline">
          <PillIndicator variant="warning" />
          needs review
        </Pill>

        {/* reviewer pill with avatar */}
        <Pill variant="secondary">
          <PillAvatar fallback="DM" />
          dmitrivMS
        </Pill>

        {/* removable label */}
        <Pill variant="secondary">
          bug
          <PillButton>
            <X className="size-3" />
          </PillButton>
        </Pill>
      </Entry>

      {/* Kibo SnippetCopyButton → GitHub commit-SHA chip: monospace SHA +
          copy-with-checkmark + a "<>" browse button. The copy button reveals
          on hover (Kibo's group-hover default — untouched). */}
      <Entry title="Commit SHA — copy chip (Kibo SnippetCopyButton)" source="02-commits">
        <span className="group flex items-center gap-1 rounded-md border bg-card px-2 py-1">
          <code className="font-mono text-xs text-muted-foreground">d75ab5e</code>
          <SnippetCopyButton value="d75ab5e" className="size-6" />
          <Button variant="ghost" size="icon" className="size-6">
            <Code2 className="size-3.5" />
          </Button>
        </span>
      </Entry>

      {/* CheckStatus → GitHub CI check state. Distinct icon shape per state
          (✓ / ✗ / ● / ⊖) so it's legible without colour. */}
      <Entry title="CI check status — icon + label (custom, Kibo-shaped)" source="02-commits · 04-checks">
        <CheckStatus state="success" count="25 / 25" />
        <CheckStatus state="failure" count="14 / 25" />
        <CheckStatus state="pending" />
        <CheckStatus state="neutral" />
      </Entry>

      {/* TimeAgo → GitHub's "N hours ago" timestamp (custom — no Kibo match). */}
      <Entry title="Relative time — &quot;N ago&quot; (custom, not Kibo relative-time)" source="01-conversation · 02-commits">
        <span className="text-sm">
          committed <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
        </span>
        <span className="text-sm">
          opened <TimeAgo date={new Date(Date.now() - 3 * 86_400_000)} />
        </span>
        <span className="text-sm">
          merged <TimeAgo date={new Date(Date.now() - 2 * 604_800_000)} />
        </span>
      </Entry>

      {/* CommentCard → GitHub timeline comment. First molecule: atoms composed. */}
      <Entry title="Comment card — molecule (Card + Avatar + TimeAgo + Pill)" source="01-conversation">
        <div className="grid w-full gap-3">
          <CommentCard initials="DM" author="dmitrivMS" role="Contributor" when={new Date(Date.now() - 5 * 3_600_000)}>
            Clear timeouts/intervals on dispose in extensions. This prevents leaked timers from
            firing after an extension host shuts down.
          </CommentCard>
          <CommentCard initials="VS" author="vscodebot" when={new Date(Date.now() - 4 * 3_600_000)}>
            The following users are being notified for files changed in this PR.
          </CommentCard>
        </div>
      </Entry>

      {/* TimelineRail → GitHub conversation timeline. Custom rail threading
          events + a comment card. Composes everything above. */}
      <Entry title="Timeline rail — full event taxonomy (custom)" source="01-conversation">
        <TimelineRail>
          {/* commit group with avatar stack */}
          <TimelineRow icon={GitCommit}>
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <AvatarStack people={[{ initials: "DM" }, { initials: "CP" }]} max={3} />
              <span>
                <span className="font-medium text-foreground">dmitrivMS</span> and others added 5 commits{" "}
                <TimeAgo date={new Date(Date.now() - 6 * 3_600_000)} />
              </span>
            </span>
          </TimelineRow>
          {/* review requested — bot actor + AI label */}
          <TimelineRow icon={Eye}>
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Avatar className="size-5">
                <AvatarFallback className="text-xs">
                  <Bot className="size-3" />
                </AvatarFallback>
              </Avatar>
              <span className="font-medium text-foreground">Copilot</span>
              <Badge variant="secondary" className="px-1.5 py-0 text-xs">
                AI
              </Badge>
              review requested due to automatic review settings <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
            </span>
          </TimelineRow>
          {/* label added */}
          <TimelineRow icon={Tag}>
            <span className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">dmitrivMS</span> added the{" "}
              <Pill variant="outline" className="px-2 py-0.5 text-xs">
                <PillIndicator variant="info" />
                perf
              </Pill>{" "}
              label <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
            </span>
          </TimelineRow>
          {/* self-assigned */}
          <TimelineRow icon={UserPlus}>
            <span className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">dmitrivMS</span> self-assigned this{" "}
              <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
            </span>
          </TimelineRow>
          {/* enabled auto-merge */}
          <TimelineRow icon={GitPullRequest}>
            <span className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">dmitrivMS</span> enabled auto-merge (squash){" "}
              <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
            </span>
          </TimelineRow>
          {/* comment */}
          <TimelineRow icon={MessageSquare}>
            <CommentCard initials="DM" author="dmitrivMS" role="Contributor" when={new Date(Date.now() - 5 * 3_600_000)}>
              Clear timeouts/intervals on dispose in extensions.
            </CommentCard>
          </TimelineRow>
          {/* started reviewing — with action button */}
          <TimelineRow icon={GitBranch}>
            <span className="flex w-full items-center gap-2 text-sm text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">Copilot</span> started reviewing on behalf of{" "}
                <span className="font-medium text-foreground">dmitrivMS</span>{" "}
                <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
              </span>
              <Button variant="outline" size="sm" className="ml-auto">
                View session
              </Button>
            </span>
          </TimelineRow>
          {/* approved review — with action button */}
          <TimelineRow icon={CheckCircle2} iconCls="bg-emerald-100 text-emerald-700">
            <span className="flex w-full items-center gap-2 text-sm text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">benibenj</span> approved these changes{" "}
                <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
              </span>
              <Button variant="link" size="sm" className="ml-auto">
                View reviewed changes
              </Button>
            </span>
          </TimelineRow>
          {/* merged — with checks-passed summary + action button */}
          <TimelineRow icon={GitMerge} iconCls="bg-primary text-primary-foreground">
            <span className="flex w-full items-start gap-2 text-sm text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">dmitrivMS</span> merged commit{" "}
                <code className="font-mono text-xs">92fe1dc</code> into <code className="font-mono text-xs">main</code>{" "}
                <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
                <span className="mt-0.5 flex items-center gap-1.5 text-xs">
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                  26 checks passed
                </span>
              </span>
              <Button variant="outline" size="sm" className="ml-auto">
                View details
              </Button>
            </span>
          </TimelineRow>
          {/* branch deleted */}
          <TimelineRow icon={GitBranch}>
            <span className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">dmitrivMS</span> deleted the{" "}
              <code className="font-mono text-xs">dev/dmitriv/perf-timers-chat</code> branch{" "}
              <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
            </span>
          </TimelineRow>
          {/* milestone added — bot actor */}
          <TimelineRow icon={Milestone}>
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">vs-code-engineering</span>
              <Badge variant="secondary" className="px-1.5 py-0 text-xs">
                Bot
              </Badge>
              added this to the <span className="font-medium text-foreground">1.123.0</span> milestone{" "}
              <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
            </span>
          </TimelineRow>
          {/* cross-referenced / mentioned this PR */}
          <TimelineRow icon={CornerUpRight}>
            <span className="grid gap-1 text-sm text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">dmitrivMS</span> mentioned this pull request{" "}
                <TimeAgo date={new Date(Date.now() - 4 * 3_600_000)} />
              </span>
              <span className="flex items-center gap-2">
                <a className="font-medium text-foreground hover:underline">
                  Follow up on Copilot comments to a previous PR #319135
                </a>
                <Pill variant="outline" className="px-2 py-0.5 text-xs">
                  <GitPullRequest className="size-3" />
                  Open
                </Pill>
              </span>
            </span>
          </TimelineRow>
        </TimelineRail>
      </Entry>

      {/* Merged banner (Kibo Banner). */}
      <Entry title="Merged banner (Kibo Banner)" source="01-conversation">
        <Banner className="max-w-2xl rounded-md">
          <BannerTitle>
            <span className="font-semibold">Pull request successfully merged and closed</span>
            <span className="opacity-90"> — you’re all set; the branch has been merged.</span>
          </BannerTitle>
        </Banner>
      </Entry>

      {/* Comment composer: Tabs (Write/Preview) + markdown toolbar + Textarea. */}
      <Entry title="Comment composer (Tabs + Textarea + toolbar)" source="01-conversation">
        <div className="w-full max-w-2xl">
          <CommentComposer />
        </div>
      </Entry>

      {/* Reactions display — existing-reaction count chips (custom chip button). */}
      <Entry title="Reactions display (count chips)" source="01-conversation">
        <div className="flex items-center gap-1.5">
          {([["👍", 12], ["🎉", 4], ["🚀", 3], ["❤️", 2]] as const).map(([e, n]) => (
            <button
              key={e}
              type="button"
              className="flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-0.5 text-xs hover:bg-accent"
            >
              <span>{e}</span>
              <span className="text-muted-foreground">{n}</span>
            </button>
          ))}
          <Button variant="ghost" size="icon" className="size-7 rounded-full text-muted-foreground">
            <Smile className="size-4" />
          </Button>
        </div>
      </Entry>

      {/* Review findings (Collapsible) + notify table (shadcn Table). */}
      <Entry title="Review findings + notify table (Collapsible + Table)" source="01-conversation">
        <div className="grid w-full max-w-2xl gap-3">
          <CommentCard initials="CP" author="Copilot" role="AI" when={new Date(Date.now() - 5 * 3_600_000)}>
            <div className="grid gap-2">
              <p>Copilot reviewed 8 files and left the following findings.</p>
              <Collapsible className="rounded-md border">
                <CollapsibleTrigger className="group flex w-full items-center gap-2 px-3 py-2 text-sm font-medium hover:bg-muted/50">
                  <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                  Copilot’s findings (2)
                </CollapsibleTrigger>
                <CollapsibleContent className="grid gap-2 border-t px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckStatus state="failure" />
                    <code className="font-mono text-xs text-muted-foreground">src/vs/workbench/api/common/extHostTimers.ts:42</code>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckStatus state="pending" />
                    <code className="font-mono text-xs text-muted-foreground">src/vs/workbench/contrib/chat/chatExtension.ts:88</code>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          </CommentCard>
          <CommentCard initials="CN" author="codenotify" when={new Date(Date.now() - 4 * 3_600_000)}>
            <div className="grid gap-2">
              <p>The following users are being notified for files changed in this PR.</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Files</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">@bpasero</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">src/vs/workbench/api/**</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">@jrieken</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">src/vs/workbench/contrib/chat/**</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CommentCard>
        </div>
      </Entry>

      {/* Kibo Tree → GitHub changed-files tree (changes page). */}
      <Entry title="File tree (Kibo Tree)" source="03-changes">
        <TreeProvider
          className="w-full max-w-sm rounded-md border"
          showLines
          defaultExpandedIds={["src", "vs", "workbench", "api", "contrib", "chat", "extensions"]}
        >
          <TreeView>
            {renderFileNodes(
              [
                {
                  id: "src",
                  name: "src",
                  children: [
                    {
                      id: "vs",
                      name: "vs",
                      children: [
                        {
                          id: "workbench",
                          name: "workbench",
                          children: [
                            {
                              id: "api",
                              name: "api/common",
                              children: [
                                { id: "f1", name: "extHost.api.impl.ts" },
                                { id: "f2", name: "extHostTimers.ts" },
                              ],
                            },
                            {
                              id: "contrib",
                              name: "contrib/chat",
                              children: [{ id: "f3", name: "chatExtension.ts" }],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  id: "extensions",
                  name: "extensions",
                  children: [{ id: "f4", name: "package.json" }],
                },
              ],
              0,
              [],
            )}
          </TreeView>
        </TreeProvider>
      </Entry>

      {/* Kibo CodeBlock (9a) → syntax highlight + theme proof, no diff yet. */}
      <Entry title="Code block — syntax highlight (Kibo, shiki)" source="03-changes">
        <CodeBlock
          data={[{ language: "typescript", filename: "extHostTimers.ts", code: SAMPLE_TS }]}
          defaultValue="typescript"
          className="max-w-2xl"
        >
          <CodeBlockBody>
            {(item) => (
              <CodeBlockItem key={item.language} value={item.language} lineNumbers>
                <CodeBlockContent language={item.language as BundledLanguage}>{item.code}</CodeBlockContent>
              </CodeBlockItem>
            )}
          </CodeBlockBody>
        </CodeBlock>
      </Entry>

      {/* Kibo CodeBlock (9b) → GitHub file diff: header + diffstat + +/- gutters. */}
      <Entry title="File diff (Kibo CodeBlock + diff notation)" source="03-changes">
        <CodeBlock
          data={[{ language: "tsx", filename: "extHostTimers.ts", code: DIFF_TS }]}
          defaultValue="tsx"
          className="max-w-2xl"
        >
          <CodeBlockHeader>
            <CodeBlockFiles>
              {(item) => (
                <CodeBlockFilename key={item.language} value={item.language}>
                  {item.filename}
                </CodeBlockFilename>
              )}
            </CodeBlockFiles>
            <span className="ml-auto mr-1 flex items-center gap-2 font-mono text-xs">
              <span className="text-emerald-600">+4</span>
              <span className="text-rose-600">−1</span>
            </span>
            <CodeBlockCopyButton />
          </CodeBlockHeader>
          <CodeBlockBody>
            {(item) => (
              <CodeBlockItem key={item.language} value={item.language} lineNumbers>
                <CodeBlockContent language={item.language as BundledLanguage}>{item.code}</CodeBlockContent>
              </CodeBlockItem>
            )}
          </CodeBlockBody>
        </CodeBlock>
      </Entry>

      {/* ── Commits page ─────────────────────────────────────────────────── */}
      <Entry title="Commits list — date group + commit rows" source="02-commits">
        <div className="w-full">
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <GitCommit className="size-4" />
            Commits on May 30, 2026
          </div>
          <Card className="overflow-hidden">
            <CommitRow initials="DM" author="dmitrivMS" message="Clear timeouts/intervals on dispose in chat extension" sha="d75ab5e" when={new Date(Date.now() - 5 * 3_600_000)} />
            <CommitRow initials="DM" author="dmitrivMS" message="Revert uneeded change" sha="de60919" when={new Date(Date.now() - 5 * 3_600_000)} verified />
            <CommitRow initials="DM" author="dmitrivMS" message="Type fix" sha="9ceac4b" when={new Date(Date.now() - 5 * 3_600_000)} state="failure" />
            <CommitRow initials="DM" author="dmitrivMS" message="Clear timeouts/intervals on dispose in extensions" sha="5825fe6" when={new Date(Date.now() - 5 * 3_600_000)} state="success" last />
          </Card>
        </div>
      </Entry>

      {/* ── Checks page ──────────────────────────────────────────────────── */}
      <Entry title="Checks page — tree rail + detail (Grid split)" source="04-checks">
        <Grid gap="none" className="w-full overflow-hidden rounded-md border">
          <GridColumn span={{ base: 12, md: 5 }} className="border-r py-1">
            <ChecksTree />
          </GridColumn>
          <GridColumn span={{ base: 12, md: 7 }} className="p-4">
            <CheckDetail />
          </GridColumn>
        </Grid>
      </Entry>

      {/* ── Changes / diff page ──────────────────────────────────────────── */}
      <Entry title="Changes — toolbar + notice + multi-file diff" source="03-changes">
        <div className="grid w-full gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Showing <span className="font-medium text-foreground">8 changed files</span> with{" "}
              <span className="text-emerald-600">38 additions</span> and{" "}
              <span className="text-rose-600">7 deletions</span>.
            </span>
            <Button size="sm">Review changes</Button>
          </div>
          <Banner className="rounded-md">
            <BannerTitle>You can also open this in your editor to review all files at once.</BannerTitle>
          </Banner>
          <FileDiffCard path="src/vs/workbench/api/common/extHostTimers.ts" add={4} del={1} lang="tsx" code={DIFF_TS} />
          <FileDiffCard path="package.json" add={1} del={1} lang="json" code={DIFF_PKG} defaultOpen={false} />
        </div>
      </Entry>

      {/* ── Composition: the full PR conversation page (Grid 8 / 4) ───────── */}
      <Entry title="COMPOSED — full PR conversation page (Grid 8/4)" source="01-conversation">
        <div className="w-full">
          <PrHeader />
          <Grid gap="lg" className="mt-4">
            <GridColumn span={{ base: 12, md: 8 }} className="grid content-start gap-4">
              <TimelineRail>
                <TimelineRow icon={GitCommit}>
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <AvatarStack people={[{ initials: "DM" }, { initials: "CP" }]} max={3} />
                    <span>
                      <span className="font-medium text-foreground">dmitrivMS</span> and others added 5 commits{" "}
                      <TimeAgo date={new Date(Date.now() - 6 * 3_600_000)} />
                    </span>
                  </span>
                </TimelineRow>
                <TimelineRow icon={MessageSquare}>
                  <CommentCard initials="DM" author="dmitrivMS" role="Contributor" when={new Date(Date.now() - 5 * 3_600_000)}>
                    Clear timeouts/intervals on dispose in extensions.
                  </CommentCard>
                </TimelineRow>
                <TimelineRow icon={CheckCircle2} iconCls="bg-emerald-100 text-emerald-700">
                  <span className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">benibenj</span> approved these changes{" "}
                    <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
                  </span>
                </TimelineRow>
                <TimelineRow icon={GitMerge} iconCls="bg-primary text-primary-foreground">
                  <span className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">dmitrivMS</span> merged commit{" "}
                    <code className="font-mono text-xs">92fe1dc</code> into{" "}
                    <code className="font-mono text-xs">main</code> <TimeAgo date={new Date(Date.now() - 5 * 3_600_000)} />
                  </span>
                </TimelineRow>
              </TimelineRail>
              <Banner className="rounded-md">
                <BannerTitle>
                  <span className="font-semibold">Pull request successfully merged and closed</span>
                </BannerTitle>
              </Banner>
              <CommentComposer />
            </GridColumn>
            <GridColumn span={{ base: 12, md: 4 }}>
              <SidebarRail />
            </GridColumn>
          </Grid>
        </div>
      </Entry>

      {/* ── Design-system additions (Primer → shadcn/Kibo, Tiers 1–3) ─────── */}
      <Entry title="Tier 1 — loading & empty states (Skeleton · Spinner · Empty)" source="—">
        <div className="grid w-full gap-4">
          <div className="grid gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-72" />
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> Loading…
          </div>
          <Empty className="max-w-md">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>No open changes</EmptyTitle>
              <EmptyDescription>This student has no IEP changes in process.</EmptyDescription>
            </EmptyHeader>
            <Button size="sm">Start a change</Button>
          </Empty>
        </div>
      </Entry>

      <Entry title="Tier 2 — posture RadioGroup · Switch · ToggleGroup" source="—">
        <div className="grid w-full gap-5">
          <div className="grid gap-2">
            <Label>Signature posture (§300.321(a)(4))</Label>
            <RadioGroup defaultValue="agree" className="gap-2">
              {(
                [
                  ["agree", "Agree"],
                  ["agree_with_exceptions", "Agree with exceptions"],
                  ["disagree", "Disagree"],
                ] as const
              ).map(([v, l]) => (
                <label key={v} className="flex items-center gap-2 text-sm text-foreground">
                  <RadioGroupItem value={v} />
                  {l}
                </label>
              ))}
            </RadioGroup>
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <Switch defaultChecked /> Notify family by email
          </label>
          <ToggleGroup type="single" defaultValue="mine" variant="outline" size="sm" className="justify-start">
            <ToggleGroupItem value="mine">My caseload</ToggleGroupItem>
            <ToggleGroupItem value="campus">Campus</ToggleGroupItem>
            <ToggleGroupItem value="org">Org</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </Entry>

      <Entry title="Tier 2 — Breadcrumb · Pagination" source="—">
        <div className="grid w-full gap-4">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink>Caseload</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink>Avery Martinez</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Annual IEP — 2026</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious />
              </PaginationItem>
              <PaginationItem>
                <PaginationLink isActive>1</PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationLink>2</PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationLink>3</PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationNext />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </Entry>

      <Entry title="Tier 1 — overlays (Tooltip · Dialog · AlertDialog)" source="—">
        <TooltipProvider>
          <div className="flex flex-wrap items-center gap-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm">
                  Hover me
                </Button>
              </TooltipTrigger>
              <TooltipContent>Required role: parent</TooltipContent>
            </Tooltip>
            <Dialog>
              <DialogTrigger asChild>
                <Button size="sm">Edit reviewers</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit reviewers</DialogTitle>
                  <DialogDescription>Add or remove required IEP-team roles.</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" size="sm">
                    Cancel
                  </Button>
                  <Button size="sm">Save</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm">Finalize…</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Put this IEP into effect?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This records the active IEP. Required signatures must be complete first.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction>Finalize</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </TooltipProvider>
      </Entry>

      <Entry title="Tier 3 — Calendar · DatePicker · Combobox" source="—">
        <div className="flex flex-wrap items-start gap-6">
          <Calendar mode="single" className="rounded-md border" />
          <div className="grid gap-3">
            <DatePicker placeholder="Meeting date" />
            <Combobox
              data={[
                { label: "Parent — A. Martinez", value: "parent" },
                { label: "LEA representative", value: "lea" },
                { label: "Special-ed teacher", value: "sped" },
              ]}
              type="role"
              defaultValue="parent"
            >
              <ComboboxTrigger className="w-64" />
              <ComboboxContent>
                <ComboboxInput />
                <ComboboxList>
                  <ComboboxEmpty />
                  <ComboboxGroup>
                    <ComboboxItem value="parent">Parent — A. Martinez</ComboboxItem>
                    <ComboboxItem value="lea">LEA representative</ComboboxItem>
                    <ComboboxItem value="sped">Special-ed teacher</ComboboxItem>
                  </ComboboxGroup>
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>
        </div>
      </Entry>

      <Entry title="Tier 1 — toasts (Sonner — click to fire)" source="—">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => toast.success("IEP put into effect")}>
            Success
          </Button>
          <Button size="sm" variant="outline" onClick={() => toast.error("Signature failed")}>
            Error
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => toast("Notice sent", { description: "Parent notified by email" })}
          >
            Default
          </Button>
        </div>
      </Entry>

      <Entry title="Tier 1 — HoverCard (@user, on hover)" source="01-conversation">
        <HoverCard>
          <HoverCardTrigger asChild>
            <Button variant="link" className="px-0">
              @dmitrivMS
            </Button>
          </HoverCardTrigger>
          <HoverCardContent>
            <div className="flex gap-3">
              <Avatar className="size-10">
                <AvatarFallback>DM</AvatarFallback>
              </Avatar>
              <div className="grid gap-0.5">
                <p className="text-sm font-semibold text-foreground">dmitrivMS</p>
                <p className="text-xs text-muted-foreground">Contributor · VS Code team</p>
              </div>
            </div>
          </HoverCardContent>
        </HoverCard>
      </Entry>

      <Entry title="Tier 2 — Command palette (⌘K)" source="—">
        <Command className="max-w-md rounded-md border">
          <CommandInput placeholder="Search students, changes…" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Students">
              <CommandItem>
                Avery Martinez <CommandShortcut>⌘1</CommandShortcut>
              </CommandItem>
              <CommandItem>Sam Carter</CommandItem>
            </CommandGroup>
            <CommandGroup heading="Actions">
              <CommandItem>Start a change</CommandItem>
              <CommandItem>Schedule ARD meeting</CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </Entry>

      <Entry title="Tier 2 — ScrollArea" source="—">
        <ScrollArea className="h-40 w-64 rounded-md border p-3">
          <div className="grid gap-2 text-sm">
            {Array.from({ length: 20 }, (_, i) => (
              <div key={i} className="text-foreground">
                Audit event #{i + 1}
              </div>
            ))}
          </div>
        </ScrollArea>
      </Entry>

      <Entry title="Tier 3 — DataTable (Kibo, sortable headers)" source="09-caseload">
        <CaseDataTable />
      </Entry>

      {/* ── Catalog: every remaining @keystone/ui primitive ──────────────── */}
      <Entry title="Catalog — typography (Eyebrow · Heading · Text · PageHeader)" source="—">
        <div className="grid w-full gap-4">
          <PageHeader
            eyebrow="Student · matter_demo"
            title="Annual IEP — 2026"
            description="The in-force plan and its open changes."
          />
          <div className="grid gap-1">
            <Eyebrow>Section</Eyebrow>
            <DSHeading>A heading</DSHeading>
            <Text tone="muted">Body text in the muted tone.</Text>
          </div>
        </div>
      </Entry>

      <Entry title="Catalog — inputs (Input · Select · Toggle · Checkbox)" source="—">
        <div className="flex flex-wrap items-center gap-3">
          <Input placeholder="Student name…" className="w-48" />
          <Select defaultValue="annual">
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="annual">Annual review</SelectItem>
              <SelectItem value="amendment">Amendment</SelectItem>
              <SelectItem value="reeval">Re-evaluation</SelectItem>
            </SelectContent>
          </Select>
          <Toggle variant="outline" size="sm">
            <Bold className="size-4" />
          </Toggle>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <Checkbox defaultChecked /> Reviewed
          </label>
        </div>
      </Entry>

      <Entry title="Catalog — Badge · StatusPill · DeadlinePill" source="—">
        <div className="grid w-full gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusPill tone="success">Signed</StatusPill>
            <StatusPill tone="warning">Excused</StatusPill>
            <StatusPill tone="danger">Missing</StatusPill>
            <StatusPill tone="info">In review</StatusPill>
            <StatusPill tone="neutral">Draft</StatusPill>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <DeadlinePill label="Annual review" due="in 5 days" tone="neutral" />
            <DeadlinePill label="Eval" due="due 3d" tone="warning" />
            <DeadlinePill label="MDR" due="overdue" tone="danger" />
            <DeadlinePill due="in 5 days" tone="warning" />
          </div>
        </div>
      </Entry>

      <Entry title="Catalog — Pill family (Kibo)" source="—">
        <div className="flex flex-wrap items-center gap-2">
          <Pill>
            <PillIndicator variant="success" />
            Online
          </Pill>
          <Pill>
            <PillStatus>Build</PillStatus>
            passing
          </Pill>
          <Pill>
            12.4k
            <PillDelta delta={12} />
          </Pill>
          <Pill>
            <Tag className="size-3 text-muted-foreground" />
            label
          </Pill>
          <Pill>
            <PillAvatarGroup>
              <PillAvatar fallback="A" />
              <PillAvatar fallback="B" />
            </PillAvatarGroup>
            2 reviewers
          </Pill>
        </div>
      </Entry>

      <Entry title="Catalog — Snippet (Kibo, tabbed code block)" source="—">
        <Snippet defaultValue="npm" className="max-w-md">
          <SnippetHeader>
            <SnippetTabsList>
              <SnippetTabsTrigger value="npm">npm</SnippetTabsTrigger>
              <SnippetTabsTrigger value="pnpm">pnpm</SnippetTabsTrigger>
            </SnippetTabsList>
            <SnippetCopyButton value="npm i @keystone/ui" />
          </SnippetHeader>
          <SnippetTabsContent value="npm">npm i @keystone/ui</SnippetTabsContent>
          <SnippetTabsContent value="pnpm">pnpm add @keystone/ui</SnippetTabsContent>
        </Snippet>
      </Entry>

      <Entry title="Catalog — Sheet · Popover (standalone overlays)" source="—">
        <div className="flex flex-wrap gap-3">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm">
                Open sheet
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Filters</SheetTitle>
                <SheetDescription>Refine the caseload.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                Open popover
              </Button>
            </PopoverTrigger>
            <PopoverContent>Quick actions for this change.</PopoverContent>
          </Popover>
        </div>
      </Entry>
    </div>
  );
}
