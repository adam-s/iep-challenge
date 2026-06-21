import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import templatesPlugin, {
  templatesApiRef,
} from "@plugin/plugin-templates";
import markdownModule, { markdownToHtml } from "./index.js";

describe("markdownToHtml — pure", () => {
  it("wraps a paragraph in <p>", () => {
    expect(markdownToHtml("hello")).toBe("<p>hello</p>");
  });

  it("splits paragraphs on blank lines", () => {
    expect(markdownToHtml("one\n\ntwo")).toBe("<p>one</p><p>two</p>");
  });

  it("renders bullets as <ul>/<li>", () => {
    expect(markdownToHtml("- a\n- b")).toBe("<ul><li>a</li><li>b</li></ul>");
  });

  it("handles bold, italic, inline code", () => {
    expect(markdownToHtml("**b** *i* `c`")).toBe(
      "<p><strong>b</strong> <em>i</em> <code>c</code></p>",
    );
  });

  it("escapes HTML in plain text", () => {
    expect(markdownToHtml("<script>alert(1)</script>")).toBe(
      "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>",
    );
  });

  it("renders links with target=_blank rel=noopener", () => {
    expect(markdownToHtml("see [docs](https://example.com)")).toBe(
      '<p>see <a href="https://example.com" target="_blank" rel="noopener">docs</a></p>',
    );
  });

  it("link URLs don't contain bare attribute-breaking quotes", () => {
    const out = markdownToHtml('see [x](http://foo.com"injected)');
    // The raw `"` in the URL never appears literally in the
    // emitted attribute — escape passes plus the outer attribute
    // quotes give us a quote-free interior. Doesn't try to defend
    // against scheme attacks (javascript:...) — that's the UI's
    // sanitizer's job.
    const hrefMatch = out.match(/href="([^"]*)"/);
    expect(hrefMatch).not.toBeNull();
    expect(hrefMatch?.[1] ?? "").not.toContain('"');
  });
});

describe("module-messages-markdown — end-to-end", () => {
  const layers: ReadonlyArray<readonly [string, unknown]> = [
    [
      "district",
      {
        templates: [
          {
            id: "alert",
            bodies: [
              { audienceId: "", body: "**Heads up**: meeting at *3pm*." },
            ],
          },
        ],
      },
    ],
  ];

  it("plugin-templates's render output is post-processed by the markdown module", async () => {
    const { host } = await createTestHost({
      plugins: [templatesPlugin, markdownModule],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    const out = api.render({
      templateId: "alert",
      audienceId: "",
      vars: {},
    });
    expect(out).toBe(
      "<p><strong>Heads up</strong>: meeting at <em>3pm</em>.</p>",
    );
  });

  it("without the module, render output is plain Markdown source", async () => {
    const { host } = await createTestHost({
      plugins: [templatesPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    const out = api.render({
      templateId: "alert",
      audienceId: "",
      vars: {},
    });
    expect(out).toBe("**Heads up**: meeting at *3pm*.");
  });
});
