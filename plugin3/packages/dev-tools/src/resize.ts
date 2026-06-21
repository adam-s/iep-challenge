/**
 * Downscale a captured screenshot to an LLM-friendly variant. Claude
 * downsamples anything past ~1568px on the long edge and bills per image
 * token, so attaching a 1280-wide full-page JPEG wastes tokens and detail.
 * We emit a width-capped, lower-quality JPEG for the model; the full-res
 * original stays for humans.
 */
import sharp from "sharp";

export async function resizeForLlm(
  input: Buffer,
  opts: { maxWidth: number; quality: number },
): Promise<Buffer> {
  return sharp(input)
    .resize({ width: opts.maxWidth, withoutEnlargement: true })
    .jpeg({ quality: opts.quality })
    .toBuffer();
}
