import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("concatenates plain class strings", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("ignores falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });

  it("applies tailwind-merge to resolve conflicts (last wins)", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("dedupes opposing utilities across multiple inputs", () => {
    expect(cn("text-sm text-base", "text-lg")).toBe("text-lg");
  });

  it("flattens nested arrays and conditional objects", () => {
    expect(cn(["a", "b"], { c: true, d: false }, "e")).toBe("a b c e");
  });
});
