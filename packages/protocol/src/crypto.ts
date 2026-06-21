/**
 * Web Crypto helpers — work identically in Node 20+ (globalThis.crypto) and
 * in the browser. P-256 ECDH for key agreement; AES-256-GCM for payloads.
 *
 * Public keys cross the wire as base64url(raw P-256). Shared secret derives
 * via HKDF-SHA-256 into a 256-bit AES key. Each ciphertext carries a fresh
 * 96-bit IV prepended to the AES-GCM output.
 */

const subtle = globalThis.crypto.subtle;

// ---- base64url ----

const b64uChars =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function toB64u(
  bytes: ArrayBuffer | Uint8Array<ArrayBufferLike>,
): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < b.length; i += 3) {
    const a = b[i]!;
    const c = i + 1 < b.length ? b[i + 1]! : 0;
    const d = i + 2 < b.length ? b[i + 2]! : 0;
    s += b64uChars[a >> 2];
    s += b64uChars[((a & 3) << 4) | (c >> 4)];
    if (i + 1 < b.length) s += b64uChars[((c & 15) << 2) | (d >> 6)];
    if (i + 2 < b.length) s += b64uChars[d & 63];
  }
  return s;
}

export function fromB64u(s: string): Uint8Array<ArrayBuffer> {
  const map = new Map<string, number>();
  for (let i = 0; i < b64uChars.length; i++) map.set(b64uChars[i]!, i);
  const out: number[] = [];
  for (let i = 0; i < s.length; i += 4) {
    const a = map.get(s[i]!)!;
    const b = map.get(s[i + 1]!)!;
    const c = i + 2 < s.length ? map.get(s[i + 2]!)! : -1;
    const d = i + 3 < s.length ? map.get(s[i + 3]!)! : -1;
    out.push((a << 2) | (b >> 4));
    if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out.push(((c & 3) << 6) | d);
  }
  // `new Uint8Array(number[])` allocates a fresh ArrayBuffer — the
  // returned view is Uint8Array<ArrayBuffer>, which is what Web Crypto
  // expects under TS 5.7+ strictness.
  return new Uint8Array(out);
}

// ---- ECDH key agreement ----

export type KeyPair = {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
};

export async function generateEcdhKeyPair(): Promise<KeyPair> {
  const kp = await subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  return kp as KeyPair;
}

export async function exportPublicKey(key: CryptoKey): Promise<string> {
  const raw = await subtle.exportKey("raw", key);
  return toB64u(raw);
}

export async function importPublicKey(b64u: string): Promise<CryptoKey> {
  return subtle.importKey(
    "raw",
    fromB64u(b64u),
    { name: "ECDH", namedCurve: "P-256" },
    true,
    [],
  );
}

export async function deriveAesKey(
  privateKey: CryptoKey,
  peerPublicKey: CryptoKey,
): Promise<CryptoKey> {
  // ECDH shared secret → HKDF → 256-bit AES-GCM key.
  const bits = await subtle.deriveBits(
    { name: "ECDH", public: peerPublicKey },
    privateKey,
    256,
  );
  const ikm = await subtle.importKey("raw", bits, "HKDF", false, [
    "deriveKey",
  ]);
  return subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(0),
      info: new TextEncoder().encode("iep-protocol/v1/aes-gcm"),
    },
    ikm,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}

// ---- AES-GCM payload sealing ----

export async function encryptJson(
  key: CryptoKey,
  payload: unknown,
): Promise<string> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const ct = await subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  const combined = new Uint8Array(iv.length + ct.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ct), iv.length);
  return toB64u(combined);
}

export async function decryptJson<T = unknown>(
  key: CryptoKey,
  ciphertext: string,
): Promise<T> {
  const combined = fromB64u(ciphertext);
  const iv = combined.slice(0, 12);
  const ct = combined.slice(12);
  const plaintext = await subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

// ---- Pair code minting ----

const PAIR_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz"; // 36 chars
const PAIR_LENGTH = 6; // 36^6 ≈ 2.2B — plenty for a short-lived routing token

export function newPairCode(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(PAIR_LENGTH));
  let s = "";
  for (let i = 0; i < PAIR_LENGTH; i++) {
    s += PAIR_ALPHABET[bytes[i]! % PAIR_ALPHABET.length];
  }
  return s;
}
