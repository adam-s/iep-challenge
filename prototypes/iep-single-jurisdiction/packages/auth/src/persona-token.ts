import { createHmac, timingSafeEqual } from "node:crypto";

// Token format: `${personId}.${issuedAtMs}.${signature}` — all parts
// base64url-encoded so the whole thing is cookie-safe. The signature
// covers `${personId}.${issuedAtMs}` so neither the personId nor the
// timestamp can be tampered with without invalidating the HMAC.
const SEP = ".";

function b64urlEncode(input: string | Buffer): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function b64urlDecode(input: string): Buffer | null {
  // Reject anything outside the base64url alphabet up front — strict input
  // shape keeps verify() honest about what it accepts.
  if (!/^[A-Za-z0-9_-]*$/.test(input)) return null;
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  try {
    return Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  } catch {
    return null;
  }
}

function sign(payload: string, secret: string): string {
  return b64urlEncode(createHmac("sha256", secret).update(payload).digest());
}

export function signPersonaToken(
  personId: string,
  secret: string,
  now: Date = new Date(),
): string {
  const idPart = b64urlEncode(personId);
  const tsPart = b64urlEncode(String(now.getTime()));
  const payload = `${idPart}${SEP}${tsPart}`;
  return `${payload}${SEP}${sign(payload, secret)}`;
}

// Verifies the HMAC, parses the personId, and optionally enforces a max
// age. Returns the personId on success, null on any failure (tamper,
// malformed, expired). Constant-time signature compare prevents timing
// oracles.
export function verifyPersonaToken(
  token: string,
  secret: string,
  maxAgeMs?: number,
  now: Date = new Date(),
): string | null {
  if (typeof token !== "string") return null;
  const parts = token.split(SEP);
  if (parts.length !== 3) return null;
  const [idPart, tsPart, sigPart] = parts;
  const expected = sign(`${idPart}${SEP}${tsPart}`, secret);
  const a = Buffer.from(sigPart);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const idBuf = b64urlDecode(idPart);
  const tsBuf = b64urlDecode(tsPart);
  if (!idBuf || !tsBuf) return null;
  const issuedAt = Number(tsBuf.toString("utf8"));
  if (!Number.isFinite(issuedAt)) return null;
  if (maxAgeMs !== undefined && now.getTime() - issuedAt > maxAgeMs) {
    return null;
  }
  return idBuf.toString("utf8");
}
