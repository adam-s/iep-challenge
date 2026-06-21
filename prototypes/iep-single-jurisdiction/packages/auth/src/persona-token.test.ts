import { describe, expect, it } from "vitest";
import { signPersonaToken, verifyPersonaToken } from "./persona-token";

const SECRET = "test-secret-do-not-use-in-prod";
const OTHER_SECRET = "different-secret";
const PERSON_ID = "11111111-2222-3333-4444-555555555555";

describe("persona-token", () => {
  it("round-trips a personId through sign + verify", () => {
    const token = signPersonaToken(PERSON_ID, SECRET);
    expect(verifyPersonaToken(token, SECRET)).toBe(PERSON_ID);
  });

  it("rejects a token signed with a different secret", () => {
    const token = signPersonaToken(PERSON_ID, OTHER_SECRET);
    expect(verifyPersonaToken(token, SECRET)).toBeNull();
  });

  it("rejects a token with a tampered signature", () => {
    const token = signPersonaToken(PERSON_ID, SECRET);
    const parts = token.split(".");
    parts[2] = parts[2]
      .split("")
      .reverse()
      .join(""); // flip the signature
    expect(verifyPersonaToken(parts.join("."), SECRET)).toBeNull();
  });

  it("rejects a token with a tampered personId payload", () => {
    const token = signPersonaToken(PERSON_ID, SECRET);
    const parts = token.split(".");
    parts[0] = parts[0].replace(/.$/, (c) => (c === "A" ? "B" : "A"));
    expect(verifyPersonaToken(parts.join("."), SECRET)).toBeNull();
  });

  it("rejects a token with a tampered timestamp", () => {
    const token = signPersonaToken(PERSON_ID, SECRET);
    const parts = token.split(".");
    parts[1] = parts[1].replace(/.$/, (c) => (c === "A" ? "B" : "A"));
    expect(verifyPersonaToken(parts.join("."), SECRET)).toBeNull();
  });

  it("rejects a malformed token (too few parts)", () => {
    expect(verifyPersonaToken("abc.def", SECRET)).toBeNull();
    expect(verifyPersonaToken("", SECRET)).toBeNull();
    expect(verifyPersonaToken("only-one-part", SECRET)).toBeNull();
  });

  it("rejects a malformed token (non-base64url chars)", () => {
    expect(verifyPersonaToken("!!!!.@@@@.####", SECRET)).toBeNull();
  });

  it("rejects an expired token when maxAgeMs is set", () => {
    const issued = new Date("2026-01-01T00:00:00Z");
    const token = signPersonaToken(PERSON_ID, SECRET, issued);
    const later = new Date(issued.getTime() + 10_000);
    expect(verifyPersonaToken(token, SECRET, 5_000, later)).toBeNull();
    expect(verifyPersonaToken(token, SECRET, 15_000, later)).toBe(PERSON_ID);
  });

  it("verifies fine when no maxAgeMs is provided, regardless of age", () => {
    const issued = new Date("2020-01-01T00:00:00Z");
    const token = signPersonaToken(PERSON_ID, SECRET, issued);
    const now = new Date("2027-01-01T00:00:00Z");
    expect(verifyPersonaToken(token, SECRET, undefined, now)).toBe(PERSON_ID);
  });

  it("rejects non-string token input", () => {
    // @ts-expect-error — testing runtime guard
    expect(verifyPersonaToken(null, SECRET)).toBeNull();
    // @ts-expect-error — testing runtime guard
    expect(verifyPersonaToken(undefined, SECRET)).toBeNull();
  });
});
