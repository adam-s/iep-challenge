import { describe, it, expect } from "vitest";
import { parseDbUrl, maintenanceUrl } from "./db";

describe("parseDbUrl", () => {
  it("parses host, port, dbname", () => {
    const u = parseDbUrl("postgres://localhost:5432/iep_control_room");
    expect(u.hostname).toBe("localhost");
    expect(u.port).toBe("5432");
    expect(u.dbName).toBe("iep_control_room");
    expect(u.username).toBeUndefined();
    expect(u.password).toBeUndefined();
  });

  it("parses credentials when present", () => {
    const u = parseDbUrl("postgres://app:s3cret@db.local:5433/iep_control_room");
    expect(u.username).toBe("app");
    expect(u.password).toBe("s3cret");
    expect(u.port).toBe("5433");
  });

  it("decodes percent-encoded password", () => {
    const u = parseDbUrl("postgres://app:p%40ss@db:5432/x");
    expect(u.password).toBe("p@ss");
  });

  it("rejects non-postgres protocol", () => {
    expect(() => parseDbUrl("mysql://x/y")).toThrow(/protocol/);
  });

  it("rejects URL without a database name", () => {
    expect(() => parseDbUrl("postgres://localhost:5432/")).toThrow(/database name/);
  });

  it("defaults port to 5432 when omitted", () => {
    const u = parseDbUrl("postgres://localhost/iep_control_room");
    expect(u.port).toBe("5432");
  });
});

describe("maintenanceUrl", () => {
  it("swaps the path to the maintenance database (default 'postgres')", () => {
    const u = parseDbUrl("postgres://localhost:5432/iep_control_room");
    expect(maintenanceUrl(u)).toBe("postgres://localhost:5432/postgres");
  });

  it("preserves credentials", () => {
    const u = parseDbUrl("postgres://app:s3cret@db:5432/iep_control_room");
    expect(maintenanceUrl(u)).toBe("postgres://app:s3cret@db:5432/postgres");
  });

  it("accepts an explicit maintenance db name", () => {
    const u = parseDbUrl("postgres://localhost:5432/iep_control_room");
    expect(maintenanceUrl(u, "template1")).toBe(
      "postgres://localhost:5432/template1",
    );
  });
});
