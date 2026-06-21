import {
  PWN_STATUS_LABEL,
  PWN_STATUS_ORDER,
} from "@iep/domain/pwn";
import { STAFF_PWN_STATUS_INTENT } from "@iep/domain/display";
import { describe, expect, it } from "vitest";
import { pwnStatusEnum } from "../schema";

// Schema-drift guard for pwn_status. Adding a new status to the schema
// without updating PWN_STATUS_ORDER + PWN_STATUS_LABEL +
// STAFF_PWN_STATUS_INTENT means /admin/pwns + /case-manager pages
// silently treat the new value as "drafted" (the soft default in the
// page-level badge).

describe("pwn_status vs domain order + label + intent maps", () => {
  it("every schema enum value is present in PWN_STATUS_ORDER", () => {
    const order = new Set<string>(PWN_STATUS_ORDER);
    for (const s of pwnStatusEnum.enumValues) {
      expect(
        order.has(s),
        `pwn_status "${s}" exists in the schema enum but not in PWN_STATUS_ORDER — add it to packages/domain/src/pwn/machine.ts`,
      ).toBe(true);
    }
  });

  it("every schema enum value has a PWN_STATUS_LABEL", () => {
    for (const s of pwnStatusEnum.enumValues) {
      expect(
        Object.prototype.hasOwnProperty.call(PWN_STATUS_LABEL, s),
        `pwn_status "${s}" has no PWN_STATUS_LABEL entry`,
      ).toBe(true);
    }
  });

  it("every schema enum value has a STAFF_PWN_STATUS_INTENT entry", () => {
    for (const s of pwnStatusEnum.enumValues) {
      expect(
        Object.prototype.hasOwnProperty.call(STAFF_PWN_STATUS_INTENT, s),
        `pwn_status "${s}" has no STAFF_PWN_STATUS_INTENT entry`,
      ).toBe(true);
    }
  });

  it("PWN_STATUS_ORDER and the schema enum have the same membership", () => {
    expect(new Set<string>(PWN_STATUS_ORDER)).toEqual(
      new Set<string>(pwnStatusEnum.enumValues),
    );
  });
});
