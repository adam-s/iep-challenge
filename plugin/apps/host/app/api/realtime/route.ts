/**
 * /api/realtime — Server-Sent Events bridge from the in-process
 * RealtimeBus to the browser.
 *
 * Iter 30 (VC-polish track). Subscribes to every declared realtime
 * topic on connect; forwards each publish as an SSE `data:` line.
 * The client opens an EventSource pointing here and receives the
 * full event stream — they filter by topic / payload on the client.
 *
 * Architecture: in-process bus stays the source of truth for
 * server-side fan-out (audit + downstream actions). SSE is purely
 * a server→browser transport so a CM clicking "Send notice" in tab
 * 1 reaches the parent's open tab 2 within a single RTT. Plays
 * cleanly with the existing publishMeetingsEvent / publish chain
 * — those calls hit the bus, which now also notifies the SSE
 * stream.
 *
 * No auth: dev-only for now. Production would gate on persona +
 * scope subscriptions to topics the persona is allowed to see.
 */
import { getHost } from "@/boot";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const { instance } = await getHost();
  const bus = instance.realtimeBus;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (eventName: string, data: unknown): void => {
        try {
          const lines = [
            `event: ${eventName}`,
            `data: ${JSON.stringify(data)}`,
            ``,
            ``,
          ].join("\n");
          controller.enqueue(encoder.encode(lines));
        } catch {
          // Client disconnected mid-send; cleanup happens via cancel().
        }
      };

      // Open with a hello event so the client knows the stream is live.
      send("hello", {
        topics: bus.list().map((t) => t.qualifiedName),
        connectedAt: new Date().toISOString(),
      });

      // Subscribe to every declared topic; one unsubscribe per topic
      // so cancel() can clean them all up.
      const unsubs: Array<() => void> = [];
      for (const entry of bus.list()) {
        const unsub = bus.subscribe(entry.qualifiedName, (payload) => {
          send("message", {
            topic: entry.qualifiedName,
            pluginId: entry.pluginId,
            payload,
            at: new Date().toISOString(),
          });
        });
        unsubs.push(unsub);
      }

      // Heartbeat every 25s so proxies / load balancers don't close
      // the connection. SSE expects comments (`: ...`) for keepalive.
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch {
          /* client gone */
        }
      }, 25_000);

      // Cleanup hook for the stream cancel.
      const cleanup = (): void => {
        clearInterval(heartbeat);
        for (const unsub of unsubs) {
          try {
            unsub();
          } catch {
            /* ignore */
          }
        }
      };

      // Stash cleanup on the controller so cancel() can reach it.
      (controller as unknown as { __cleanup?: () => void }).__cleanup = cleanup;
    },
    cancel(controller) {
      const cleanup = (controller as unknown as { __cleanup?: () => void })
        .__cleanup;
      if (typeof cleanup === "function") cleanup();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
