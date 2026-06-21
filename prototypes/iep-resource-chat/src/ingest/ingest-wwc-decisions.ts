import type { Source } from "@/data/source-types";

export type ExistingIngestState = {
  checksum: string | null;
  chunkCount: number;
};

export function isFullTextIngestEligible(source: Source): boolean {
  return Boolean(
    source.fullTextPdfUrl && source.rightsStatus === "public-domain",
  );
}

export function shouldSkipIngest({
  force,
  existingChecksum,
  newChecksum,
  chunkCount,
}: {
  force: boolean;
  existingChecksum: string | null;
  newChecksum: string;
  chunkCount: number;
}): boolean {
  return !force && existingChecksum === newChecksum && chunkCount > 0;
}
