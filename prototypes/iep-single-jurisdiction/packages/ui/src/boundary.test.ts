import { execSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Design-system boundary: enforce the deterministic patterns the
// "design-consistency" skill cannot mechanize from prose. See
// .claude/skills/design-consistency/SKILL.md for the judgment-layer
// review that pairs with this grep test.
//
// Same structure as packages/data/src/boundary.test.ts.

const REPO_ROOT = path.resolve(__dirname, "../../../");

function grep(pattern: string, paths: string): string[] {
  const out = execSync(
    // -E extended regex, -l files only, -n with numbers — we use -rEn for
    // file:line output. Excludes are handled per-call via grep --include.
    `grep -rEn ${pattern} ` +
      `--include='*.ts' --include='*.tsx' --include='*.mts' ` +
      `${paths} 2>/dev/null || true`,
    { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
  );
  return out
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => !l.includes("/node_modules/"))
    .filter((l) => !l.includes("/.next/"))
    .filter((l) => !l.includes("/.snapshots/"))
    .filter((l) => !l.match(/\.test\.tsx?:/));
}

describe("design-system boundary", () => {
  it("no arbitrary-value Tailwind classes outside packages/ui", () => {
    // Pattern: e.g. text-[#abc], bg-[rgb(...)], p-[17px], focus-visible:ring-[color:...]
    // Tailwind v4 auto-generates utilities from @theme tokens, so apps
    // should always use the named utility (text-muted-foreground), never
    // the arbitrary-value escape hatch.
    const offenders = grep(
      "'\\b(text|bg|border|p[trblxy]?|m[trblxy]?|gap|w|h|rounded|space|ring|fill|stroke|outline|divide|shadow|opacity|leading|tracking)-\\[' ",
      "apps packages",
    ).filter((line) => !line.startsWith("packages/ui/"));

    expect(
      offenders,
      `Arbitrary-value Tailwind outside packages/ui:\n${offenders.join("\n")}\n\n` +
        `Tailwind v4 auto-generates utilities for tokens declared in ` +
        `packages/ui/src/styles/globals.css @theme block. Use the named ` +
        `utility (e.g. text-muted-foreground) instead of the arbitrary-value ` +
        `escape (text-[color:var(--color-muted-foreground)]).`,
    ).toEqual([]);
  });

  it("no inline React style prop in apps or packages", () => {
    const offenders = grep("'style=\\{\\{'", "apps packages").filter(
      (line) => !line.startsWith("packages/ui/"),
    );

    expect(
      offenders,
      `Inline style={{}} prop found:\n${offenders.join("\n")}\n\n` +
        `Tokens come from @iep/ui. Add a variant to the primitive ` +
        `(class-variance-authority) or extend the @theme block rather ` +
        `than inlining CSS.`,
    ).toEqual([]);
  });

  it("no bare <button> / <input> / <table> in app surfaces (use @iep/ui primitives)", () => {
    // Match opening tags only; ignore self-references inside ui package.
    // `<input type="hidden">` is exempt: it's a data carrier inside a
    // form, not a styled UI element, so there's no primitive to forward
    // it to.
    const offenders = grep(
      "'<(button|input|table)\\b'",
      "apps",
    ).filter((line) => !/<input[^>]*type="hidden"/.test(line));

    expect(
      offenders,
      `Bare HTML primitives in app surfaces — use @iep/ui equivalents:\n` +
        `${offenders.join("\n")}\n\n` +
        `Import Button / Input / Table from "@iep/ui". A new visual ` +
        `state is a new cva variant on the primitive, not a one-off ` +
        `className spike.`,
    ).toEqual([]);
  });

  it("no hardcoded color literals (hex / rgb / oklch / hsl) outside packages/ui/styles", () => {
    // Match literal color values inside JSX/TS source.
    // Hex form must be inside an attribute or string, not e.g. `# heading`.
    const offenders = grep(
      "'(#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?\\b|\\b(rgb|rgba|oklch|hsl|hsla)\\()'",
      "apps packages",
    )
      .filter((line) => !line.startsWith("packages/ui/src/styles/"))
      // viz/ is a workshop primitive that renders SVG via @xyflow/react.
      // SVG `fill`/`stroke` attributes don't resolve CSS custom properties
      // reliably across the chart renderer's code paths, so the viz layer
      // is the one workshop room allowed hex constants (collected in its
      // own theme.ts, treated as the viz palette).
      .filter((line) => !line.startsWith("packages/ui/src/viz/"));

    expect(
      offenders,
      `Hardcoded color literal outside packages/ui/src/styles:\n` +
        `${offenders.join("\n")}\n\n` +
        `Colors must come from tokens declared in ` +
        `packages/ui/src/styles/globals.css @theme block. Reference them ` +
        `via the generated utility (e.g. bg-primary) or, in @iep/ui ` +
        `primitives only, via var(--color-...).`,
    ).toEqual([]);
  });

  it("no stray *.css files in apps beyond globals.css importing @iep/ui/styles.css", () => {
    const filesOut = execSync(
      `find apps -name '*.css' -not -path '*/node_modules/*' ` +
        `-not -path '*/.next/*' 2>/dev/null || true`,
      { cwd: REPO_ROOT, encoding: "utf8" },
    );
    const files = filesOut.split("\n").filter(Boolean);

    const offenders: string[] = [];
    for (const file of files) {
      if (!file.endsWith("/globals.css")) {
        offenders.push(`${file} — only globals.css is allowed in apps`);
        continue;
      }
      const contents = execSync(`cat ${JSON.stringify(file)}`, {
        cwd: REPO_ROOT,
        encoding: "utf8",
      }).trim();
      if (contents !== `@import "@iep/ui/styles.css";`) {
        offenders.push(
          `${file} — must contain only \`@import "@iep/ui/styles.css";\` ` +
            `(found ${contents.length} chars of other content)`,
        );
      }
    }

    expect(
      offenders,
      `App-level CSS drift:\n${offenders.join("\n")}\n\n` +
        `Apps should not introduce CSS. Tokens and component styles live ` +
        `in packages/ui. The only allowed app CSS file is globals.css, ` +
        `containing exactly the @iep/ui/styles.css re-import.`,
    ).toEqual([]);
  });
});
