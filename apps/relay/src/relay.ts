import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { WebSocketServer, type WebSocket } from "ws";
import type { ClientMessage, ServerMessage } from "@iep/protocol";
import { DEBUG } from "@iep/debug";

/**
 * Stateful WebSocket relay. Two kinds of clients:
 *   - laptop: long-lived Electron background process, identifies itself with `register`
 *   - phone:  short-lived browser session, joins a laptop's pair code
 *
 * Pair routing is held server-side. The relay never inspects or
 * persists message bodies — `msg` envelopes carry opaque ciphertext
 * that only the paired peer can decrypt.
 *
 * Grace window: when a laptop's WS closes, its pairs are marked
 * orphaned and scheduled for deletion in `graceMs`. If the same
 * `deviceId` re-registers within that window, the new socket reattaches
 * to the existing pair entries. This survives ALB idle-timeout closes,
 * brief wifi blips, and laptop dev-reloads. The phone's ECDH session
 * is preserved because the relay never touched its keys.
 *
 * Exported as a factory so the integration suite can run a real relay
 * on an ephemeral port; `server.ts` is the env-configured entry point.
 */

export type RelayOptions = {
  port: number;
  /** Serve the SPA's built dist/ over HTTP from the same origin. */
  staticDir?: string;
  /** Keep bound pairs alive this long after the laptop's WS closes. */
  graceMs?: number;
  /** WS ping interval. Must stay well under the ALB idle-timeout (~60s). */
  pingMs?: number;
  /** Evict pairs that were created but never joined after this long. */
  pendingPairTtlMs?: number;
  /** Max live pairs a single laptop (deviceId) may hold. */
  maxPairsPerDevice?: number;
};

export type Relay = {
  /** Resolves once the server is accepting connections. */
  listening: Promise<number>;
  close(): Promise<void>;
};

type Pair = {
  laptop: WebSocket;
  deviceId: string;
  phone?: WebSocket;
  // Set while the laptop is gone. Cleared on reattach; fires deletion
  // if the grace window expires first.
  orphanTimer?: NodeJS.Timeout;
  // Set from creation until a phone joins. A pair nobody ever joins
  // must not live as long as the laptop's connection — a laptop that
  // stays connected for weeks regenerating QR codes would otherwise
  // grow the map without bound.
  pendingTimer?: NodeJS.Timeout;
};

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json",
};

export function createRelay(opts: RelayOptions): Relay {
  const STATIC_DIR = opts.staticDir;
  const GRACE_MS = opts.graceMs ?? 600_000;
  const PING_INTERVAL_MS = opts.pingMs ?? 25_000;
  const PENDING_PAIR_TTL_MS = opts.pendingPairTtlMs ?? 900_000;
  const MAX_PAIRS_PER_DEVICE = opts.maxPairsPerDevice ?? 16;

  const laptops = new Map<string, WebSocket>(); // deviceId → currently-attached socket
  const pairs = new Map<string, Pair>(); // pairCode → Pair

  function send(ws: WebSocket, payload: ServerMessage) {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload));
  }

  function forwardToPeer(from: WebSocket, pairCode: string, raw: string) {
    const pair = pairs.get(pairCode);
    if (!pair) return;
    const peer = from === pair.phone ? pair.laptop : pair.phone;
    if (peer && peer.readyState === peer.OPEN) peer.send(raw);
  }

  function deletePair(code: string, reason: string) {
    const pair = pairs.get(code);
    if (!pair) return;
    if (pair.orphanTimer) clearTimeout(pair.orphanTimer);
    if (pair.pendingTimer) clearTimeout(pair.pendingTimer);
    pairs.delete(code);
    DEBUG("pair-lifecycle", "pair-deleted", () => ({ pairCode: code, reason }));
  }

  function reattach(deviceId: string, ws: WebSocket): number {
    let count = 0;
    for (const [code, pair] of pairs) {
      if (pair.deviceId !== deviceId) continue;
      if (pair.orphanTimer) {
        clearTimeout(pair.orphanTimer);
        pair.orphanTimer = undefined;
      }
      pair.laptop = ws;
      count++;
      DEBUG("pair-lifecycle", "pair-reattached", () => ({
        pairCode: code,
        deviceId,
      }));
    }
    return count;
  }

  function orphanPairsOwnedBy(ws: WebSocket) {
    for (const [code, pair] of pairs) {
      if (pair.laptop !== ws) continue;
      DEBUG("pair-lifecycle", "pair-orphaned", () => ({
        pairCode: code,
        deviceId: pair.deviceId,
        graceMs: GRACE_MS,
      }));
      pair.orphanTimer = setTimeout(() => {
        deletePair(code, "grace-window-expired");
      }, GRACE_MS);
    }
  }

  function log(event: string, fields: Record<string, unknown> = {}) {
    // Always-on connection-level telemetry. Never includes pairCodes or
    // message bodies. Rich pair-lifecycle traces go through DEBUG().
    console.log(
      JSON.stringify({ t: new Date().toISOString(), event, ...fields }),
    );
  }

  // ---- HTTP: SPA static serve + health ----

  function serveStatic(req: http.IncomingMessage, res: http.ServerResponse) {
    if (!STATIC_DIR) {
      res.statusCode = 404;
      res.end("relay only");
      return;
    }
    const reqUrl = new URL(req.url ?? "/", `http://${req.headers.host}`);
    let pathname = reqUrl.pathname;
    // SPA fallback: /m, /m/... → serve index.html so the React app handles routing
    if (pathname === "/" || pathname === "/m" || pathname.startsWith("/m/")) {
      pathname = "/index.html";
    }
    const dir = path.resolve(STATIC_DIR);
    const filePath = path.resolve(dir, "." + pathname);
    if (!filePath.startsWith(dir + path.sep) && filePath !== dir) {
      res.statusCode = 403;
      res.end("forbidden");
      return;
    }
    fs.stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) {
        // Fallback to index.html for unknown paths (SPA owns routing)
        const fallback = path.join(dir, "index.html");
        fs.readFile(fallback, (e2, data) => {
          if (e2) {
            res.statusCode = 404;
            res.end("not found");
            return;
          }
          res.setHeader("Content-Type", MIME[".html"]!);
          res.end(data);
        });
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
      // long cache for hashed asset files; no cache for index.html
      if (filePath.endsWith("index.html")) {
        res.setHeader("Cache-Control", "no-cache");
      } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
      fs.createReadStream(filePath).pipe(res);
    });
  }

  const server = http.createServer((req, res) => {
    if (req.url === "/healthz") {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/plain");
      res.end("ok");
      return;
    }
    serveStatic(req, res);
  });

  // ---- WebSocket upgrade ----

  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (ws) => {
    let role: "laptop" | "phone" | null = null;
    let myDeviceId: string | null = null;
    let myPairCode: string | null = null;

    // Keepalive — prevents the ALB idle-timeout from closing the
    // connection during quiet periods. Browsers and `ws` auto-pong.
    // Pong tracking detects half-open TCP (peer vanished without FIN):
    // a socket that misses a full ping interval is terminated so it
    // doesn't linger in `laptops`/`pairs` until the OS gives up.
    let isAlive = true;
    ws.on("pong", () => {
      isAlive = true;
    });
    const pingTimer = setInterval(() => {
      if (ws.readyState !== ws.OPEN) return;
      if (!isAlive) {
        log("ping-timeout", { role });
        ws.terminate(); // fires "close" → normal cleanup path
        return;
      }
      isAlive = false;
      ws.ping();
    }, PING_INTERVAL_MS);

    ws.on("message", (data) => {
      let m: ClientMessage;
      try {
        m = JSON.parse(data.toString()) as ClientMessage;
      } catch {
        return;
      }

      switch (m.type) {
        case "register": {
          role = "laptop";
          myDeviceId = m.deviceId;
          laptops.set(m.deviceId, ws);
          // If this deviceId had bound pairs that were orphaned within
          // the grace window, the new socket inherits them. The phone's
          // ECDH session is unchanged.
          const reattached = reattach(m.deviceId, ws);
          send(ws, { type: "registered" });
          log("laptop-registered", { deviceId: m.deviceId, reattached });
          break;
        }
        case "create-pair": {
          if (role !== "laptop" || myDeviceId === null) return;
          // Multi-tenant guard: a pairCode owned by a DIFFERENT device
          // must never be overwritten — accidental 36^6 collisions and
          // deliberate squatting would both silently hijack another
          // teacher's routing entry. Same-device re-creates are the
          // laptop re-advertising unbound pairs after a reconnect and
          // just refresh the socket.
          const existing = pairs.get(m.pairCode);
          if (existing && existing.deviceId !== myDeviceId) {
            send(ws, { type: "error", reason: "pair-code-taken" });
            log("pair-code-collision", { deviceId: myDeviceId });
            return;
          }
          if (existing) deletePair(m.pairCode, "recreated-by-owner");
          let owned = 0;
          for (const pair of pairs.values()) {
            if (pair.deviceId === myDeviceId) owned++;
          }
          if (owned >= MAX_PAIRS_PER_DEVICE) {
            send(ws, { type: "error", reason: "too-many-pairs" });
            log("pair-cap-hit", { deviceId: myDeviceId });
            return;
          }
          const pair: Pair = { laptop: ws, deviceId: myDeviceId };
          pair.pendingTimer = setTimeout(() => {
            deletePair(m.pairCode, "never-joined");
          }, PENDING_PAIR_TTL_MS);
          pairs.set(m.pairCode, pair);
          send(ws, { type: "pair-pending" });
          DEBUG("pair-lifecycle", "pair-created", () => ({
            pairCode: m.pairCode,
            deviceId: myDeviceId,
          }));
          break;
        }
        case "join-pair": {
          const pair = pairs.get(m.pairCode);
          if (!pair) {
            send(ws, { type: "error", reason: "unknown-pair" });
            return;
          }
          role = "phone";
          myPairCode = m.pairCode;
          if (pair.pendingTimer) {
            clearTimeout(pair.pendingTimer);
            pair.pendingTimer = undefined;
          }
          // A join replaces any previous phone socket (same device
          // reconnecting after a WS death, or a different device taking
          // over). Close the old socket explicitly so the displaced
          // device sees a clean disconnect instead of silently timing
          // out behind a zombie connection.
          if (pair.phone && pair.phone !== ws) {
            const old = pair.phone;
            pair.phone = undefined; // close handler must not clear the new phone
            if (old.readyState === old.OPEN || old.readyState === old.CONNECTING) {
              old.close();
              log("phone-replaced");
            }
          }
          pair.phone = ws;
          send(pair.laptop, {
            type: "phone-joined",
            pairCode: m.pairCode,
            phonePubKey: m.phonePubKey,
          });
          send(ws, { type: "pair-bound" });
          DEBUG("pair-lifecycle", "pair-bound", () => ({
            pairCode: m.pairCode,
          }));
          break;
        }
        case "msg": {
          // Opaque forward. Relay does not parse `ciphertext`.
          forwardToPeer(ws, m.pairCode, data.toString());
          break;
        }
      }
    });

    ws.on("close", () => {
      clearInterval(pingTimer);
      if (role === "laptop" && myDeviceId) {
        // Only clear the laptop entry if WE are still the registered
        // socket; a fresh register from a reconnect may have replaced us
        // already, and reattach() would have already moved our pairs.
        if (laptops.get(myDeviceId) === ws) laptops.delete(myDeviceId);
        orphanPairsOwnedBy(ws);
        log("laptop-gone", { deviceId: myDeviceId });
      } else if (role === "phone" && myPairCode) {
        const pair = pairs.get(myPairCode);
        if (pair && pair.phone === ws) pair.phone = undefined;
        log("phone-gone");
      }
    });
  });

  const listening = new Promise<number>((resolve, reject) => {
    server.once("error", reject);
    server.listen(opts.port, () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : opts.port;
      log("listening", {
        port,
        static: STATIC_DIR ?? null,
        graceMs: GRACE_MS,
        pingMs: PING_INTERVAL_MS,
        pendingPairTtlMs: PENDING_PAIR_TTL_MS,
      });
      resolve(port);
    });
  });

  return {
    listening,
    close() {
      for (const code of [...pairs.keys()]) deletePair(code, "shutdown");
      for (const client of wss.clients) client.terminate();
      return new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}
