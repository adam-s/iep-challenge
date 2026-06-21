/**
 * reviewDeadline — the pure compliance-deadline engine behind the timeline's
 * annual-review alert. Time is injected (`now` is a param, never read), so the
 * ok / due_soon / overdue boundaries are deterministic. Anchored to an effective
 * date + a 12-month interval (§300.324(b)) with a 30-day warning window.
 */
import { describe, it, expect } from "vitest";
import { reviewDeadline, reviewDueCell } from "./index.js";

const EFFECTIVE = "2025-06-12T14:00:00.000Z"; // IEP executed; annual review due 2026-06-12

describe("reviewDeadline", () => {
  it("computes the due date one year after the effective date", () => {
    const d = reviewDeadline(EFFECTIVE, "2026-01-01T00:00:00.000Z");
    expect(d.dueDate).toBe("2026-06-12T14:00:00.000Z");
    expect(d.label).toBe("Annual review");
  });

  it("is 'ok' when comfortably ahead (beyond the 30-day window)", () => {
    const d = reviewDeadline(EFFECTIVE, "2026-01-01T00:00:00.000Z");
    expect(d.status).toBe("ok");
    expect(d.daysRemaining).toBeGreaterThan(30);
  });

  it("is 'due_soon' within the 30-day window (the alert)", () => {
    const d = reviewDeadline(EFFECTIVE, "2026-05-31T00:00:00.000Z");
    expect(d.status).toBe("due_soon");
    expect(d.daysRemaining).toBe(12); // 2026-05-31 → 2026-06-12
  });

  it("is 'overdue' once the due date has passed (negative daysRemaining)", () => {
    const d = reviewDeadline(EFFECTIVE, "2026-07-01T00:00:00.000Z");
    expect(d.status).toBe("overdue");
    expect(d.daysRemaining).toBeLessThan(0);
  });

  it("honors a custom interval + warning window + label", () => {
    // A triennial re-eval: 36 months, due 2028-06-12; 60-day warning.
    const d = reviewDeadline(EFFECTIVE, "2028-05-01T00:00:00.000Z", { label: "Re-evaluation", intervalMonths: 36, soonDays: 60 });
    expect(d.label).toBe("Re-evaluation");
    expect(d.dueDate).toBe("2028-06-12T14:00:00.000Z");
    expect(d.status).toBe("due_soon"); // 42 days out, within the 60-day window
  });
});

describe("reviewDueCell — the caseload column projection", () => {
  const at = (now: string) => reviewDueCell(reviewDeadline(EFFECTIVE, now));

  it("maps each status to a short, toned chip", () => {
    expect(at("2026-01-01T00:00:00.000Z")).toEqual({ kind: "reviewDue", label: "On track", tone: "success" });
    expect(at("2026-05-31T00:00:00.000Z")).toEqual({ kind: "reviewDue", label: "Due soon", tone: "warning" });
    expect(at("2026-07-01T00:00:00.000Z")).toEqual({ kind: "reviewDue", label: "Overdue", tone: "danger" });
  });
});
