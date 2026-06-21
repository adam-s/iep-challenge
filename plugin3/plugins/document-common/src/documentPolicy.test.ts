/**
 * document.read evaluated directly — the FERPA gate is the highest-stakes policy
 * in the suite, so the pre-share allowlist is exercised exhaustively: a family
 * member with a valid guardianship edge is STILL denied a draft, and only the
 * post-share states open it. Author/admin/staff branches covered too.
 */
import { describe, it, expect } from "vitest";
import { evaluate, type Edge, type Principal } from "@keystone/rights";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { documentReadPolicy, POST_SHARE_STATES } from "./index.js";

const M = "m-9";
const guardianEdge: Edge = { predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M };
const pat: Principal = { id: "pat", kind: "family" };

function canRead(principal: Principal, target: Record<string, unknown>, edges?: ReadonlyArray<Edge>) {
  return evaluate(documentReadPolicy, { principal, target, ...(edges !== undefined ? { edges } : {}) }).allowed;
}

describe("document.read — author / admin / staff", () => {
  it("the author always reads their own document, regardless of state", () => {
    const author: Principal = { id: "casey", kind: "case_manager" };
    expect(canRead(author, { authorPartyId: "casey", matterId: M, state: "draft" }, [])).toBe(true);
  });

  it("administrator and auditor bypass", () => {
    expect(canRead({ id: "a", kind: "administrator" }, { matterId: M, state: "draft" })).toBe(true);
    expect(canRead({ id: "v", kind: "auditor" }, { matterId: M, state: "draft" })).toBe(true);
  });

  it("staff read any state WITH a team edge, not without", () => {
    const casey: Principal = { id: "casey", kind: "case_manager" };
    const teamEdge: Edge = { predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M };
    expect(canRead(casey, { authorPartyId: "other", matterId: M, state: "draft" }, [teamEdge])).toBe(true);
    expect(canRead(casey, { authorPartyId: "other", matterId: M, state: "draft" }, [])).toBe(false);
  });
});

describe("document.read — FERPA pre-share gate (family/student)", () => {
  it("DENIES a guardian a PRE-SHARE draft even with a valid GUARDIAN_OF edge", () => {
    // The crux: edge present, but state is draft → hidden. A leak here is a FERPA violation.
    expect(canRead(pat, { authorPartyId: "casey", matterId: M, state: "draft" }, [guardianEdge])).toBe(false);
    expect(canRead(pat, { authorPartyId: "casey", matterId: M, state: "drafted" }, [guardianEdge])).toBe(false);
    expect(canRead(pat, { authorPartyId: "casey", matterId: M, state: "in_review" }, [guardianEdge])).toBe(false);
  });

  it("ALLOWS a guardian once the document is in any POST-SHARE state", () => {
    for (const state of POST_SHARE_STATES) {
      expect(canRead(pat, { authorPartyId: "casey", matterId: M, state }, [guardianEdge])).toBe(true);
    }
  });

  it("DENIES a guardian a post-share doc WITHOUT the edge (and fail-closed without edges)", () => {
    expect(canRead(pat, { authorPartyId: "casey", matterId: M, state: "sent" }, [])).toBe(false);
    expect(canRead(pat, { authorPartyId: "casey", matterId: M, state: "sent" })).toBe(false); // edges unloaded
  });

  it("is fail-closed when state is absent (a new pre-share state is hidden by omission)", () => {
    expect(canRead(pat, { authorPartyId: "casey", matterId: M }, [guardianEdge])).toBe(false);
    // a hypothetical new internal state not on the allowlist → denied
    expect(canRead(pat, { authorPartyId: "casey", matterId: M, state: "brand_new_internal" }, [guardianEdge])).toBe(false);
  });

  it("a student reads a shared doc with an IS_STUDENT edge", () => {
    const sam: Principal = { id: "sam", kind: "student" };
    const studentEdge: Edge = { predicate: DirectoryPredicate.IS_STUDENT, subject: "sam", object: M };
    expect(canRead(sam, { authorPartyId: "casey", matterId: M, state: "finalized" }, [studentEdge])).toBe(true);
    expect(canRead(sam, { authorPartyId: "casey", matterId: M, state: "draft" }, [studentEdge])).toBe(false);
  });
});

describe("POST_SHARE_STATES — allowlist drift guard", () => {
  it("contains EXACTLY the 13 post-share states and no known pre-share state", () => {
    // Freeze the contents: adding a state must be a DELIBERATE test edit, not a
    // silent pass. The post-share loop above derives its expectations from this
    // array, so it can't catch an erroneous addition — this is that guard.
    expect([...POST_SHARE_STATES].sort()).toEqual(
      // pending_signatures: adjournment-for-signatures IS the share moment — the
      // family signs what they read (a DELIBERATE 2026-06 addition with the acts slice).
      // active_with_exceptions + rejected: the §300.300 outcome states — the family
      // keeps reading the plan they partially accepted or declined (a DELIBERATE
      // 2026-06 addition with the outcome-paths slice).
      [
        "acknowledged",
        "active",
        "active_with_exceptions",
        "finalized",
        "granted",
        "objected",
        "pending_signatures",
        "refused",
        "rejected",
        "requested",
        "revoked",
        "sent",
        "voided",
      ].sort(),
    );
    // No known internal/pre-share state may ever appear here (a FERPA leak).
    for (const preShare of ["draft", "drafted", "proposed", "in_review", "under_review", "notice_pending", "pending", "triggered"]) {
      expect(POST_SHARE_STATES as readonly string[]).not.toContain(preShare);
    }
  });
});
