import { handleChatStream } from "@mastra/ai-sdk";
import { createUIMessageStreamResponse } from "ai";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WEB_SEARCH_ENABLED_CONTEXT_KEY } from "@/mastra/tools/policy-web-search-tool";
import { POST } from "./route";

vi.mock("@/mastra", () => ({ mastra: { test: true } }));
vi.mock("@mastra/ai-sdk", () => ({
  handleChatStream: vi.fn().mockResolvedValue("test-stream"),
}));
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return {
    ...actual,
    createUIMessageStreamResponse: vi.fn(
      ({ stream }: { stream: unknown }) =>
        Response.json({ stream: String(stream) }),
    ),
  };
});

describe("POST /api/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("injects web-search request context and instructions into Mastra", async () => {
    const response = await POST(
      new Request("https://example.test/api/chat", {
        method: "POST",
        body: JSON.stringify({
          messages: [{ role: "user", parts: [{ type: "text", text: "Hi" }] }],
          audience: "parent",
          jurisdiction: "NY",
          webSearch: false,
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(createUIMessageStreamResponse).toHaveBeenCalledWith({
      stream: "test-stream",
    });
    expect(handleChatStream).toHaveBeenCalledTimes(1);

    const params = vi.mocked(handleChatStream).mock.calls[0][0].params;
    expect(params.requestContext?.get(WEB_SEARCH_ENABLED_CONTEXT_KEY)).toBe(
      false,
    );
    expect(params.instructions).toContain("Audience: parent");
    expect(params.instructions).toContain("Jurisdiction filter: NY");
    expect(params.instructions).toContain("Web search is DISABLED");
  });

  it("rejects request bodies without a messages array", async () => {
    const response = await POST(
      new Request("https://example.test/api/chat", {
        method: "POST",
        body: JSON.stringify({ webSearch: true }),
      }),
    );

    expect(response.status).toBe(400);
    expect(handleChatStream).not.toHaveBeenCalled();
  });
});
