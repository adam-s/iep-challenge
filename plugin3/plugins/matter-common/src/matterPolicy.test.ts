/**
 * matter.read evaluated directly (pure, no DB) — proves the FERPA caseload gate
 * is faithful: each persona class is allowed/denied exactly as plugin2 intended,
 * and every edge-gated branch is fail-closed when edges aren't loaded.
 */
import { describe, it, expect } from "vitest";
import { evaluate, type Edge, type Principal } from "@keystone/rights";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { matterReadPolicy } from "./index.js";

const M = "m-9";
const target = { matterId: M };
const allow = (principal: Principal, edges?: ReadonlyArray<Edge>) =>
  evaluate(matterReadPolicy, { principal, target, ...(edges !== undefined ? { edges } : {}) }).allowed;

const edgeTo = (predicate: string, subject: string): Edge => ({ predicate, subject, object: M });

describe("matter.read", () => {
  it("administrator and auditor bypass (no edges needed)", () => {
    expect(allow({ id: "a", kind: "administrator" })).toBe(true);
    expect(allow({ id: "v", kind: "auditor" })).toBe(true);
  });

  it("family reads only WITH a GUARDIAN_OF edge to the matter", () => {
    const pat: Principal = { id: "pat", kind: "family" };
    expect(allow(pat, [edgeTo(DirectoryPredicate.GUARDIAN_OF, "pat")])).toBe(true);
    expect(allow(pat, [])).toBe(false); // loaded, no edge → deny
    expect(allow(pat)).toBe(false); // edges not loaded → fail-closed
    expect(allow(pat, [{ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-OTHER" }])).toBe(false);
  });

  it("student reads only WITH an IS_STUDENT edge", () => {
    const stu: Principal = { id: "sam", kind: "student" };
    expect(allow(stu, [edgeTo(DirectoryPredicate.IS_STUDENT, "sam")])).toBe(true);
    expect(allow(stu, [])).toBe(false);
  });

  it("school staff read with a CASE_MANAGES / TEACHES / EVALUATES edge, not without", () => {
    const casey: Principal = { id: "casey", kind: "case_manager" };
    expect(allow(casey, [edgeTo(DirectoryPredicate.CASE_MANAGES, "casey")])).toBe(true);
    const teacher: Principal = { id: "sam", kind: "special_ed_teacher" };
    expect(allow(teacher, [edgeTo(DirectoryPredicate.TEACHES, "sam")])).toBe(true);
    const psych: Principal = { id: "priya", kind: "evaluator" };
    expect(allow(psych, [edgeTo(DirectoryPredicate.EVALUATES, "priya")])).toBe(true);
    // staff with no edge → deny (caseload scoping)
    expect(allow(casey, [])).toBe(false);
    // a GUARDIAN_OF edge does NOT satisfy the staff branch (wrong predicate for the kind)
    expect(allow(casey, [edgeTo(DirectoryPredicate.GUARDIAN_OF, "casey")])).toBe(false);
  });

  it("an unknown persona kind is denied even with a matching edge", () => {
    const stranger: Principal = { id: "x", kind: "guest" };
    expect(allow(stranger, [edgeTo(DirectoryPredicate.GUARDIAN_OF, "x")])).toBe(false);
  });

  it("is fail-closed when matterId is absent from the target", () => {
    expect(evaluate(matterReadPolicy, { principal: { id: "pat", kind: "family" }, target: {}, edges: [] }).allowed).toBe(
      false,
    );
  });
});
