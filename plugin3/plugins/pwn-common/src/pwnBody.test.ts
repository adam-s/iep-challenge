/**
 * The §300.503(b) completeness gate + the PWN policies. The gate is the legal
 * floor enforced at send; whitespace/non-string/missing all count as missing,
 * and a complete profile yields []. The policies are spot-checked for the
 * role + matter-access composition.
 */
import { describe, it, expect } from "vitest";
import { evaluate, type Edge, type Policy, type Principal } from "@keystone/rights";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import {
  missingPwnBodyFields,
  PWN_BODY_KEYS,
  pwnSendPolicy,
  pwnAcknowledgePolicy,
} from "./index.js";

function fullBody(): Record<string, string> {
  return Object.fromEntries(PWN_BODY_KEYS.map((k) => [k, `value for ${k}`]));
}

describe("missingPwnBodyFields (§300.503 gate)", () => {
  it("returns all seven for an empty profile", () => {
    expect(missingPwnBodyFields({})).toEqual([...PWN_BODY_KEYS]);
  });

  it("returns [] for a complete profile", () => {
    expect(missingPwnBodyFields(fullBody())).toEqual([]);
  });

  it("counts whitespace-only and non-string values as missing", () => {
    const body = { ...fullBody(), proposedAction: "   ", reasonForAction: 42 as unknown as string };
    expect(missingPwnBodyFields(body)).toEqual(["proposedAction", "reasonForAction"]);
  });

  it("requires otherFactors to be affirmatively recorded (a present 'none' counts)", () => {
    const body = { ...fullBody(), otherFactors: "none" };
    expect(missingPwnBodyFields(body)).toEqual([]);
    const blank = { ...fullBody(), otherFactors: "" };
    expect(missingPwnBodyFields(blank)).toEqual(["otherFactors"]);
  });
});

describe("pwn policies (role + matter access)", () => {
  const M = "m-9";
  const caseManagerEdge: Edge = { predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M };
  const guardianEdge: Edge = { predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M };
  const can = (p: Policy, principal: Principal, edges: ReadonlyArray<Edge>) =>
    evaluate(p, { principal, target: { matterId: M }, edges }).allowed;

  it("pwn.send: a case manager WITH a CASE_MANAGES edge may send; family may not", () => {
    expect(can(pwnSendPolicy, { id: "casey", kind: "case_manager" }, [caseManagerEdge])).toBe(true);
    expect(can(pwnSendPolicy, { id: "casey", kind: "case_manager" }, [])).toBe(false); // no caseload edge
    expect(can(pwnSendPolicy, { id: "pat", kind: "family" }, [guardianEdge])).toBe(false); // wrong role
  });

  it("pwn.acknowledge: a guardian WITH a GUARDIAN_OF edge may acknowledge; staff may not", () => {
    expect(can(pwnAcknowledgePolicy, { id: "pat", kind: "family" }, [guardianEdge])).toBe(true);
    expect(can(pwnAcknowledgePolicy, { id: "casey", kind: "case_manager" }, [caseManagerEdge])).toBe(false);
  });
});
