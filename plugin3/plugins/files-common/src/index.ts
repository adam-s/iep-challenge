/**
 * @keystone/plugin-files-common — the document ARTIFACT layer's contract
 * (P7a; the legal-DMS "artifact half": the record half — versions, acts,
 * models — already exists). Three artifact kinds ride ONE doc type ("file"):
 *   - uploads: outside paperwork (private evaluations, signed paper consent,
 *     doctor letters) entering the matter's document history;
 *   - executed artifacts: the frozen, print-faithful render of a signed
 *     document (what the family actually signed), stored at execution;
 *   - any future generated record (translations, transfer packages).
 * Blobs are content-addressed (sha256) and deduplicated; the carrying
 * DOCUMENT row is what FERPA gates — download enforces document.read on it.
 */
import { z } from "zod";
import { policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const FILES_PLUGIN_ID = "files";

/** The doc type a stored artifact rides (listed in the Files tab like any record). */
export const FILE_DOC_TYPE = "file";

/** Upload bounds — generous for scanned multi-page TIFFs, hostile to abuse. */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

/**
 * The formats the market's document history accepts (PowerSchool names "PDF,
 * Word, and multi-page TIFF") plus common photo scans. An allowlist — anything
 * else is rejected at the seam (no SVG/HTML: both can carry active content).
 */
export const ALLOWED_UPLOAD_MIME: ReadonlySet<string> = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "image/tiff",
]);

/** Where an artifact came from — an upload by a person, or a system render. */
export const FILE_SOURCES = ["upload", "executed_render"] as const;
export type FileSource = (typeof FILE_SOURCES)[number];

/**
 * The "file" document's profile — the P6 model registered by files-backend.
 * The blob itself lives in the content-addressed store; this is its metadata.
 */
export const FileProfile = z
  .object({
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    fileName: z.string().min(1).max(255),
    mimeType: z.string().min(1).max(120),
    sizeBytes: z.number().int().positive(),
    source: z.enum(FILE_SOURCES),
    /** A plain-language note from the uploader ("Private OT evaluation, May 2026"). */
    note: z.string().max(500).optional(),
    /** For executed renders: the document + version this artifact freezes. */
    sourceDocumentId: z.string().optional(),
    sourceVersionN: z.number().int().positive().optional(),
  })
  .strict();
export type FileProfile = z.infer<typeof FileProfile>;

/**
 * files.upload — who may add outside paperwork to a matter's history: any
 * matter member (staff with a team edge, the guardian, the student at the age
 * of majority). Parents SUBMITTING records (an outside evaluation) is a first-
 * class flow, not a staff-only convenience. Admin/auditor bypass rides along.
 */
export const filesUploadPolicy: Policy = policy("files.upload", matterAccessExpr);

/** Realtime topic published when a matter's files change (open Files tabs refetch). */
export const FILES_TOPIC = "files/changed";
