import { handleChatStream } from "@mastra/ai-sdk";
import { RequestContext } from "@mastra/core/request-context";
import { createUIMessageStreamResponse, type UIMessage } from "ai";
import { z } from "zod";
import { mastra } from "@/mastra";
import { audienceSchema, jurisdictionSchema } from "@/data/source-types";
import {
  WEB_SEARCH_ENABLED_CONTEXT_KEY,
} from "@/mastra/tools/policy-web-search-tool";
import {
  type JurisdictionFilter,
  webSearchInstructions,
} from "./chat-options";

export async function POST(req: Request) {
  let body: {
    messages: UIMessage[];
    audience: z.infer<typeof audienceSchema> | "all";
    jurisdiction: JurisdictionFilter;
    webSearch: boolean;
  };
  try {
    body = z
      .object({
        messages: z.array(z.custom<UIMessage>()),
        audience: audienceSchema.or(z.literal("all")).default("all"),
        jurisdiction: jurisdictionSchema.or(z.literal("ALL")).default("ALL"),
        webSearch: z.boolean().default(false),
      })
      .passthrough()
      .parse(await req.json());
  } catch (err) {
    return Response.json(
      { error: "invalid request body", detail: (err as Error).message },
      { status: 400 },
    );
  }

  const webInstr = webSearchInstructions(body.webSearch, body.jurisdiction);

  try {
    const stream = await handleChatStream({
      mastra,
      agentId: "iepResourceAgent",
      version: "v6",
      sendSources: true,
      params: {
        messages: body.messages,
        maxSteps: 6,
        requestContext: new RequestContext([
          [WEB_SEARCH_ENABLED_CONTEXT_KEY, body.webSearch],
        ]),
        instructions: `
Current user context:
- Audience: ${body.audience}
- Jurisdiction filter: ${body.jurisdiction}

For this request, pass jurisdiction="${body.jurisdiction}" and audience="${body.audience}" when using search-iep-sources or search-iep-passages unless the user explicitly asks about a different state or role.

${webInstr}
`,
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch (err) {
    console.error("[/api/chat] handler failed:", err);
    return Response.json(
      {
        error: "chat handler failed",
        detail: (err as Error).message,
      },
      { status: 500 },
    );
  }
}
