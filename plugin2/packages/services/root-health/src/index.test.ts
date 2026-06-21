import { describe, expect, it } from "vitest";
import { HealthChecker } from "./index.js";

describe("HealthChecker", () => {
  it("reports ok with only the built-in self-check", async () => {
    const h = new HealthChecker();
    const report = await h.check();
    expect(report.status).toBe("ok");
    expect(Object.keys(report.checks)).toEqual(["self"]);
    expect(report.checks["self"]?.status).toBe("ok");
  });

  it("ok + ok = ok", async () => {
    const h = new HealthChecker();
    h.register("db", () => ({ status: "ok" }));
    const report = await h.check();
    expect(report.status).toBe("ok");
  });

  it("ok + degraded = degraded", async () => {
    const h = new HealthChecker();
    h.register("cache", () => ({ status: "degraded", message: "slow" }));
    const report = await h.check();
    expect(report.status).toBe("degraded");
    expect(report.checks["cache"]?.message).toBe("slow");
  });

  it("degraded + fail = fail", async () => {
    const h = new HealthChecker();
    h.register("cache", () => ({ status: "degraded" }));
    h.register("db", () => ({ status: "fail", message: "no connection" }));
    const report = await h.check();
    expect(report.status).toBe("fail");
    expect(report.checks["db"]?.message).toBe("no connection");
  });

  it("an async check that throws is recorded as fail with the error message", async () => {
    const h = new HealthChecker();
    h.register("flaky", async () => {
      throw new Error("kaboom");
    });
    const report = await h.check();
    expect(report.status).toBe("fail");
    expect(report.checks["flaky"]).toEqual({
      status: "fail",
      message: "kaboom",
    });
  });

  it("rejects duplicate check names", () => {
    const h = new HealthChecker();
    h.register("db", () => ({ status: "ok" }));
    expect(() => h.register("db", () => ({ status: "ok" }))).toThrowError(
      /duplicate health check "db"/,
    );
  });

  it("unregister removes the check", async () => {
    const h = new HealthChecker();
    h.register("db", () => ({ status: "fail" }));
    h.unregister("db");
    const report = await h.check();
    expect(report.status).toBe("ok");
    expect(Object.keys(report.checks)).toEqual(["self"]);
  });

  it("report.at is an ISO timestamp", async () => {
    const h = new HealthChecker();
    const report = await h.check();
    expect(report.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
