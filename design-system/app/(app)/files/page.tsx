import Link from "next/link";
import {
  ChevronRight,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  LayoutGrid,
  List as ListIcon,
  Upload,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Timestamp } from "@/components/ui/timestamp";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { cabinetFiles, cabinetFolders, type CabinetFile } from "@/lib/sample/records";
import { SectionLabel } from "@/components/ui/section";

function fileIcon(kind: CabinetFile["kind"]) {
  switch (kind) {
    case "pdf":
    case "doc":
      return FileText;
    case "sheet":
      return FileSpreadsheet;
    case "audio":
      return FileAudio;
    case "image":
      return FileImage;
    default:
      return FileText;
  }
}

type View = "list" | "grid";

export default async function FilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const view: View = sp.view === "grid" ? "grid" : "list";

  return (
    <Page>
      <PageHeader
        eyebrow="Files"
        title="Cabinet"
        description="Documents organized by where they live in the work: students, evaluations, meetings, compliance."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex overflow-hidden rounded-md border border-border">
              <Link
                href="/files?view=list"
                aria-current={view === "list"}
                aria-label="List view"
                className={cn(
                  "flex size-7 items-center justify-center transition-colors",
                  view === "list" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted",
                )}
              >
                <ListIcon className="size-3.5" strokeWidth={1.75} />
              </Link>
              <Link
                href="/files?view=grid"
                aria-current={view === "grid"}
                aria-label="Grid view"
                className={cn(
                  "flex size-7 items-center justify-center border-l border-border transition-colors",
                  view === "grid" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted",
                )}
              >
                <LayoutGrid className="size-3.5" strokeWidth={1.75} />
              </Link>
            </div>
            <Button size="sm">
              <Upload /> Upload
            </Button>
          </div>
        }
      />
      <PageBody>
        <nav className="mb-6 flex items-center gap-1 text-label text-muted-foreground">
          <Link href="/files" className="hover:text-foreground">
            Files
          </Link>
          <ChevronRight className="size-3" strokeWidth={1.75} />
          <span className="text-foreground">Students</span>
        </nav>

        <section className="mb-8">
          <SectionLabel className="mb-3">
            Folders
          </SectionLabel>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {cabinetFolders.map((f) => (
              <li key={f.id}>
                <Card size="sm" className="gap-0 p-4 transition-colors hover:bg-surface-sunk">
                  <span className="mb-3 inline-flex size-9 items-center justify-center rounded-md bg-muted text-primary">
                    <Folder className="size-4" strokeWidth={1.75} />
                  </span>
                  <div className="text-body font-medium text-foreground">{f.name}</div>
                  <div className="mt-0.5 text-label text-muted-foreground">
                    {f.count} items · <Timestamp variant="inline">{f.modified}</Timestamp>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionLabel className="mb-3">
            Files in Students
          </SectionLabel>
          {view === "list" ? <FileList /> : <FileGrid />}
        </section>
      </PageBody>
    </Page>
  );
}

function FileList() {
  return (
    <Card size="sm" className="gap-0 overflow-hidden p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Name</TableHead>
            <TableHead>Tags</TableHead>
            <TableHead>Modified</TableHead>
            <TableHead className="pr-4 text-right">Size</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cabinetFiles.map((file) => {
            const Icon = fileIcon(file.kind);
            return (
              <TableRow key={file.id}>
                <TableCell className="pl-4">
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    <span className="truncate text-foreground">{file.name}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    {file.tags.map((t) => (
                      <Badge key={t} variant="secondary" className="font-normal">
                        {t}
                      </Badge>
                    ))}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <Timestamp variant="inline">{file.modified}</Timestamp> · {file.modifiedBy}
                </TableCell>
                <TableCell className="pr-4 text-right font-mono text-micro text-muted-foreground">
                  {file.size}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

function FileGrid() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {cabinetFiles.map((file) => {
        const Icon = fileIcon(file.kind);
        return (
          <li key={file.id}>
            <Card size="sm" className="gap-0 p-4 transition-colors hover:bg-surface-sunk">
              <span className="mb-3 inline-flex size-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <Icon className="size-4" strokeWidth={1.75} />
              </span>
              <div className="truncate text-body font-medium text-foreground">{file.name}</div>
              <div className="mt-0.5 text-label text-muted-foreground">
                {file.modified} · {file.size}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {file.tags.map((t) => (
                  <Badge key={t} variant="secondary" className="font-normal">
                    {t}
                  </Badge>
                ))}
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
