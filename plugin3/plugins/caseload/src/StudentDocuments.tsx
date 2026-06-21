/**
 * StudentDocuments — the Files tab: the matter's documents OF RECORD (the IEP, and
 * the formal artifacts delivered to a parent — PWN, meeting notices), like a repo's
 * file list. The conversation (messages) and not-yet-modeled assessments are NOT
 * here (see temp/design/documents-as-files-page.md). Each row EXPANDS to its
 * version history — the append-only content-revision chain ("commits"), newest
 * first; clicking a version reveals its REDLINE (the per-field diff vs the prior
 * version — slice c, lifting §6.6 now that real snapshots exist).
 *
 * A document of record is a legal artifact: once a version is signed and accepted it
 * is FROZEN — a change is a NEW version, never an edit. This view only READS, so it
 * states what exists + what changed; it never implies a row is editable.
 */
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Download, Printer, Upload } from "lucide-react";
import {
  Button,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Text,
  Timestamp,
} from "@keystone/ui";
import { useIdentity } from "@keystone/frontend-plugin-api";
import type { DocumentRecordView, DocumentFieldDiff } from "@keystone/plugin-caseload-common";
import { useDocuments } from "./useDocuments.js";
import { useDocumentHistory } from "./useDocumentHistory.js";
import { useDocumentDiff } from "./useDocumentDiff.js";
import { openArtifact, uploadFile } from "./filesApi.js";

/** A humane label for a document-of-record type (the file's "kind"). */
const TYPE_LABEL: Readonly<Record<string, string>> = {
  iep: "IEP",
  pwn: "Prior written notice",
  meeting_notice: "Meeting notice",
  file: "File",
  progress_report: "Progress report",
};

/** Types with a registered print model — they get the Print action (P7a render). */
const PRINTABLE_TYPES: ReadonlySet<string> = new Set(["iep", "pwn", "meeting_notice", "progress_report"]);

/** A humane label for a document state (the lifecycle position). */
const STATE_LABEL: Readonly<Record<string, string>> = {
  draft: "Draft",
  active: "In force",
  drafted: "Draft",
  sent: "Sent",
  acknowledged: "Acknowledged",
  objected: "Objected",
  voided: "Voided",
  superseded: "Superseded",
};

function labelFor(map: Readonly<Record<string, string>>, key: string): string {
  return map[key] ?? key;
}

/** The redline tone per diff kind — a leading +/−/~ glyph so it reads in grayscale too. */
const DIFF_MARK: Readonly<Record<DocumentFieldDiff["kind"], { readonly glyph: string; readonly cls: string }>> = {
  added: { glyph: "+", cls: "text-success" },
  removed: { glyph: "−", cls: "text-danger" },
  changed: { glyph: "~", cls: "text-warning" },
};

/** One version's per-field redline (vs its predecessor). Fetched only when opened. */
function VersionDiff({ documentId, versionN }: { readonly documentId: string; readonly versionN: number }) {
  const diff = useDocumentDiff(documentId, versionN, true);
  if (diff.isPending) return <Text tone="muted">Loading changes…</Text>;
  if (diff.isError) return <p className="text-sm text-destructive">Couldn’t load the changes.</p>;
  const fields = diff.data?.fields ?? [];
  if (diff.data?.baseVersionN === null) return <Text tone="muted">Initial content.</Text>;
  if (fields.length === 0) return <Text tone="muted">No content changes in this revision.</Text>;

  return (
    <ul className="grid gap-1.5">
      {fields.map((f) => {
        const mark = DIFF_MARK[f.kind];
        return (
          <li key={f.path} className="grid gap-0.5">
            <span className="flex items-baseline gap-2">
              <span className={`shrink-0 font-mono text-xs font-semibold ${mark.cls}`} aria-hidden>{mark.glyph}</span>
              <span className="font-mono text-xs text-foreground">{f.path}</span>
            </span>
            {f.before !== null ? <span className="pl-5 text-sm text-muted-foreground line-through">{f.before}</span> : null}
            {f.after !== null ? <span className="pl-5 text-sm text-foreground">{f.after}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The expanded panel for one document — its version history, newest first. The
 * server returns the chain oldest-first; we reverse so the latest revision reads at
 * the top (GitHub-commits order). Clicking a version toggles its redline below it.
 */
function DocumentHistory({ documentId }: { readonly documentId: string }) {
  const history = useDocumentHistory(documentId);
  const [openVersion, setOpenVersion] = useState<number | null>(null);
  if (history.isPending) return <Text tone="muted">Loading history…</Text>;
  if (history.isError) return <p className="text-sm text-destructive">Couldn’t load the history.</p>;
  const versions = history.data ?? [];
  if (versions.length === 0) return <Text tone="muted">No revisions recorded.</Text>;

  return (
    <ol className="grid gap-2">
      {[...versions].reverse().map((v) => {
        const showing = openVersion === v.versionN;
        return (
          <li key={v.versionN} className="grid gap-1">
            <button
              type="button"
              onClick={() => setOpenVersion((cur) => (cur === v.versionN ? null : v.versionN))}
              aria-expanded={showing}
              className="flex items-baseline gap-3 text-left hover:text-foreground"
            >
              <span className="shrink-0 font-mono text-xs text-muted-foreground">v{v.versionN}</span>
              <span className="text-sm text-foreground">{v.changeSummary ?? "Revised"}</span>
              <span className="text-sm text-muted-foreground">· {v.createdByPartyId}</span>
              <Timestamp className="text-sm" value={v.createdAt} />
            </button>
            {showing ? (
              <div className="pl-6">
                <VersionDiff documentId={documentId} versionN={v.versionN} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function DocumentRow({ doc }: { readonly doc: DocumentRecordView }) {
  const [open, setOpen] = useState(false);
  const me = useIdentity();
  const isFile = doc.type === "file";
  const printable = PRINTABLE_TYPES.has(doc.type);
  return (
    <>
      <TableRow className="cursor-pointer" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <TableCell className="font-medium text-foreground">
          <span className="flex items-center gap-2">
            <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`} />
            {doc.title}
          </span>
        </TableCell>
        <TableCell className="text-muted-foreground">{labelFor(TYPE_LABEL, doc.type)}</TableCell>
        <TableCell className="text-muted-foreground">{doc.authorPartyId}</TableCell>
        <TableCell className="text-muted-foreground">{labelFor(STATE_LABEL, doc.state)}</TableCell>
        <TableCell className="text-right">
          <Timestamp value={doc.updatedAt} />
        </TableCell>
        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
          {isFile ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Open ${doc.title}`}
              onClick={() => void openArtifact(me, `/api/files/${doc.id}/download`, undefined)}
            >
              <Download className="size-4" aria-hidden /> Open
            </Button>
          ) : printable ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Print ${doc.title}`}
              onClick={() => void openArtifact(me, `/api/files/${doc.id}/print`, undefined)}
            >
              <Printer className="size-4" aria-hidden /> Print
            </Button>
          ) : null}
        </TableCell>
      </TableRow>
      {open ? (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={6} className="bg-muted/30">
            <div className="py-1 pl-6">
              {isFile ? <Text tone="muted">A stored file — open it to view; uploads have no revision chain.</Text> : <DocumentHistory documentId={doc.id} />}
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  );
}

/** The upload control — outside paperwork enters the record here (staff AND family). */
function UploadControl({ matterId }: { readonly matterId: string }) {
  const me = useIdentity();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (file: File | undefined): Promise<void> => {
    if (file === undefined) return;
    setBusy(true);
    setError(null);
    try {
      await uploadFile(me, { matterId, file });
      await queryClient.invalidateQueries({ queryKey: ["caseload", "documents", matterId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "upload failed");
    } finally {
      setBusy(false);
      if (inputRef.current !== null) inputRef.current.value = "";
    }
  };
  return (
    <div className="flex items-center gap-3">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.tif,.tiff"
        className="hidden"
        onChange={(e) => void pick(e.target.files?.[0])}
        aria-label="Choose a file to add"
      />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Upload className="size-4" aria-hidden /> {busy ? "Adding…" : "Add a document"}
      </Button>
      {error !== null ? <span className="text-sm text-destructive">{error}</span> : null}
    </div>
  );
}

export function StudentDocuments({ matterId }: { readonly matterId: string }) {
  const docs = useDocuments(matterId);

  if (docs.isPending) return <Text tone="muted">Loading…</Text>;
  if (docs.isError) return <p className="text-sm text-destructive">Couldn’t load the documents.</p>;
  const rows = docs.data ?? [];

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <Text tone="muted">Documents of record — drafts stay private until shared.</Text>
        <UploadControl matterId={matterId} />
      </div>
      {rows.length === 0 ? (
        <Text tone="muted">No documents of record on this case yet.</Text>
      ) : (
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Updated</TableHead>
                <TableHead className="text-right" aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((doc: DocumentRecordView) => (
                <DocumentRow key={doc.id} doc={doc} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
