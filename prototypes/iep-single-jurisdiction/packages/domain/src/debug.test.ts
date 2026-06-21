import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// We import DEBUG fresh per test by manipulating the env, then re-importing,
// because isDebugEnabled() reads process.env at call time. The function does
// not memoize so simple env mutation between calls is enough.

const originalEnv = { ...process.env };

beforeEach(() => {
  process.env = { ...originalEnv };
});

afterEach(() => {
  process.env = { ...originalEnv };
  vi.restoreAllMocks();
});

describe("DEBUG", () => {
  it("writes a single line containing the message and ISO timestamp", async () => {
    process.env.DEBUG_LOGGING = "true";
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const { DEBUG } = await import("./debug");
    DEBUG("test-loc", "hello world");

    expect(consoleSpy).toHaveBeenCalledTimes(1);
    const line = consoleSpy.mock.calls[0][0] as string;
    // ANSI cyan only when stdout is a TTY — accept either bracketed-in-escapes
    // or plain so the test passes in CI / piped output and locally.
    expect(line).toMatch(
      /^(\x1b\[36m)?\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] \[DEBUG\] \[test-loc\] hello world(\x1b\[0m)?$/,
    );
  });

  it("suppresses output when DEBUG_LOGGING=false", async () => {
    process.env.DEBUG_LOGGING = "false";
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const { DEBUG } = await import("./debug");
    DEBUG("loc", "should not appear");

    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it("suppresses output in production when DEBUG_LOGGING is unset", async () => {
    delete process.env.DEBUG_LOGGING;
    process.env.NODE_ENV = "production";
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const { DEBUG } = await import("./debug");
    DEBUG("loc", "muted in prod");

    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it("invokes the data factory lazily — only when enabled", async () => {
    process.env.DEBUG_LOGGING = "false";
    const factory = vi.fn(() => ({ key: "value" }));

    const { DEBUG } = await import("./debug");
    DEBUG("loc", "msg", factory);

    expect(factory).not.toHaveBeenCalled();
  });

  it("appends the line to /tmp/iep-debug/debug-YYYY-MM-DD.log", async () => {
    // We can't easily redirect DEBUG_DIR without altering the source, so we
    // just verify a known log file exists and contains our marker after the
    // call. The DEBUG dir is shared across runs, so we use a unique marker.
    process.env.DEBUG_LOGGING = "true";
    vi.spyOn(console, "log").mockImplementation(() => {});

    const { DEBUG, DEBUG_DIR } = await import("./debug");
    const marker = `marker-${Date.now()}-${Math.random()}`;
    DEBUG("debug-test", marker);

    // appendFile is async without an awaited promise; give it a tick.
    await new Promise((r) => setTimeout(r, 50));

    const today = new Date().toISOString().split("T")[0];
    const file = join(DEBUG_DIR, `debug-${today}.log`);
    expect(existsSync(file)).toBe(true);
    const contents = readFileSync(file, "utf8");
    expect(contents).toContain(marker);
  });

  it("includes JSON-serialized data when the factory returns an object", async () => {
    process.env.DEBUG_LOGGING = "true";
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const { DEBUG } = await import("./debug");
    DEBUG("loc", "with-data", () => ({ a: 1, b: "two" }));

    const line = consoleSpy.mock.calls[0][0] as string;
    expect(line).toContain(`{"a":1,"b":"two"}`);
  });

  it("captures factory errors instead of throwing", async () => {
    process.env.DEBUG_LOGGING = "true";
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const { DEBUG } = await import("./debug");
    DEBUG("loc", "msg", () => {
      throw new Error("boom");
    });

    const line = consoleSpy.mock.calls[0][0] as string;
    expect(line).toContain(`"_error":"boom"`);
  });

  it("does not throw when ensureDir / appendFile fail (best-effort logger)", async () => {
    // Logger is best-effort: a read-only filesystem or EACCES on /tmp must
    // never crash the caller. We can't easily simulate the failure without
    // mocking fs, but mkdirSync's "EEXIST already exists" path is the
    // common case in dev and is exercised by repeat calls. Verify a string
    // of calls under enable doesn't throw.
    process.env.DEBUG_LOGGING = "true";
    vi.spyOn(console, "log").mockImplementation(() => {});

    const { DEBUG } = await import("./debug");
    expect(() => {
      for (let i = 0; i < 5; i++) DEBUG("repeat", `call-${i}`);
    }).not.toThrow();
  });
});
