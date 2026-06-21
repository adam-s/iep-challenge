// Server-Sent Events bridge for the in-process RealtimeBus.
//
// The bus is fire-and-forget and in-process (foundation-hardening §3): a
// server action publishes an invalidation SIGNAL (not data), and this route
// forwards it to the browser as an SSE `data:` line. The client's useRealtime
// hook then calls router.refresh() and the RSC re-runs its selectors — the
// source of truth stays request/response; the stream is just a cache-bust.
//
// Addressing: `?topic=<qualifiedName>` (e.g. messages.inbox). The topic must
// be a declared bus topic. Each topic defines its own viewer-scoping so a
// stream only carries events the connected persona is entitled to — for
// messages.inbox that is "the viewer is one of the event's recipients."
//
// In-process only: publisher (server action) and subscriber (this route) live
// in the same Node process, so the bus delivers directly. A multi-process
// deploy would need the deferred WebSocket/Redis fan-out behind the same bus
// contract; nothing here changes when that lands.

import { getHost } from "@/boot";
import { identityApiRef } from "@plugin/core";
import { DEBUG } from "@plugin/debug";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Per-topic predicate: may this viewer receive this event? Keeps the
// recipient-scope in the bridge (mirrors the inbox read gate) rather than
// trusting the client to filter. Unknown topics default to deny.
function isForViewer(
  topic: string,
  payload: unknown,
  viewerId: string,
): boolean {
  if (topic === "messages.inbox") {
    const ev = payload as { readonly recipientPartyIds?: readonly string[] };
    return Array.isArray(ev.recipientPartyIds)
      ? ev.recipientPartyIds.includes(viewerId)
      : false;
  }
  return false;
}

export async function GET(req: Request): Promise<Response> {
  const topic = new URL(req.url).searchParams.get("topic");
  if (topic === null || topic.length === 0) {
    return new Response("topic query param is required", { status: 400 });
  }

  const { instance } = await getHost();
  const bus = instance.realtimeBus;
  if (!bus.has(topic)) {
    return new Response(`unknown realtime topic "${topic}"`, { status: 404 });
  }

  const persona = await instance.apiRegistry
    .get(identityApiRef)
    .getActivePersona();
  if (persona === undefined || persona === null) {
    return new Response("no active persona", { status: 401 });
  }
  const viewerId = persona.id;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const safeEnqueue = (chunk: string): void => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      // Open the stream so the client's onopen fires immediately.
      safeEnqueue(`: connected to ${topic}\n\n`);
      DEBUG("realtime.sse", "subscribed", () => ({ topic, viewerId }));

      const unsubscribe = bus.subscribe(topic, (payload) => {
        const forViewer = isForViewer(topic, payload, viewerId);
        DEBUG("realtime.sse", forViewer ? "forward" : "skip", () => ({
          topic,
          viewerId,
          recipientPartyIds: (payload as { recipientPartyIds?: unknown })
            .recipientPartyIds,
        }));
        if (!forViewer) return;
        // Signal only — no message body crosses the wire. The client
        // refreshes and the RSC re-reads through the normal access gate.
        safeEnqueue(`data: ${JSON.stringify({ topic })}\n\n`);
      });

      // Heartbeat: keep intermediaries from dropping an idle connection.
      const heartbeat = setInterval(() => safeEnqueue(": ping\n\n"), 25000);

      const teardown = (): void => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
      req.signal.addEventListener("abort", teardown);
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
    },
  });
}
