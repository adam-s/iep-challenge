import { execFile } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PDFParse } from "pdf-parse";
import { DEBUG } from "@/lib/debug";

const MAX_BYTES = 25 * 1024 * 1024;
const NULL_BYTE = /\x00/g;
const execFileAsync = promisify(execFile);

type Page = { pageNumber: number; text: string };

async function parseWithPdftotext(buffer: Uint8Array): Promise<Page[] | null> {
  const dir = mkdtempSync(path.join(tmpdir(), "iep-pdf-"));
  const filePath = path.join(dir, "input.pdf");
  try {
    writeFileSync(filePath, buffer);
    const { stdout } = await execFileAsync(
      "pdftotext",
      ["-layout", "-enc", "UTF-8", filePath, "-"],
      { maxBuffer: 20 * 1024 * 1024 },
    );
    return stdout
      .split("\f")
      .map((text, index) => ({
        pageNumber: index + 1,
        text: text.replace(NULL_BYTE, "").trim(),
      }))
      .filter((page) => page.text.length > 0);
  } catch (err) {
    DEBUG("parse-pdf", "pdftotext fallback failed", () => ({
      error: (err as Error).message,
    }));
    return null;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function parseWithPdfJs(buffer: Uint8Array): Promise<Page[]> {
  const parser = new PDFParse({ data: buffer });
  try {
    const parsed = await parser.getText();
    return parsed.pages
      .map((page) => ({
        pageNumber: page.num,
        text: (page.text ?? "").replace(NULL_BYTE, "").trim(),
      }))
      .filter((page) => page.text.length > 0);
  } finally {
    parser.destroy();
  }
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch (err) {
    return Response.json(
      { error: "expected multipart/form-data", detail: (err as Error).message },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "missing file field" }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ error: "file is empty" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json(
      { error: `file too large (max ${MAX_BYTES / 1024 / 1024} MB)` },
      { status: 413 },
    );
  }
  if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return Response.json(
      { error: "only PDF files are accepted" },
      { status: 415 },
    );
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  let pages: Page[] | null = null;
  let parser: "pdftotext" | "pdfjs" = "pdftotext";

  pages = await parseWithPdftotext(buffer);
  if (!pages || pages.length === 0) {
    parser = "pdfjs";
    try {
      pages = await parseWithPdfJs(buffer);
    } catch (err) {
      DEBUG("parse-pdf", "both parsers failed", () => ({
        filename: file.name,
        error: (err as Error).message,
      }));
      return Response.json(
        { error: "failed to parse PDF", detail: (err as Error).message },
        { status: 422 },
      );
    }
  }

  if (!pages || pages.length === 0) {
    return Response.json(
      { error: "PDF appears to contain no extractable text" },
      { status: 422 },
    );
  }

  const text = pages
    .map((page) => `[p.${page.pageNumber}] ${page.text}`)
    .join("\n\n");

  DEBUG("parse-pdf", "parsed PDF", () => ({
    filename: file.name,
    bytes: file.size,
    pageCount: pages.length,
    chars: text.length,
    parser,
  }));

  return Response.json({
    filename: file.name,
    pageCount: pages.length,
    chars: text.length,
    parser,
    text,
  });
}
