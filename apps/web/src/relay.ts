import {
  decryptJson,
  deriveAesKey,
  encryptJson,
  exportPublicKey,
  generateEcdhKeyPair,
  importPublicKey,
  type ClientMessage,
  type Envelope,
  type Payload,
  type ServerMessage,
} from "@iep/protocol";

/**
 * Phone-side relay client. Reads pair info from the URL hash, opens the WS,
 * derives the shared AES key, then exposes a typed request/response wrapper
 * over the encrypted `msg` envelope.
 *
 * Requests are matched to responses by `requestId` — a monotonic id the
 * client injects into every outgoing payload and the laptop echoes back.
 * Two in-flight requests with the same `action` no longer collide.
 *
 * Reconnect: when the browser kills the WS (tab backgrounded, screen
 * lock, brief network drop) the class schedules a reconnect with
 * exponential backoff (2s → 4s → 8s → 16s). Each attempt mints a fresh
 * ECDH keypair and re-issues `join-pair` on the same pairCode; the
 * laptop re-derives `sharedKey` on receipt of the new public key. A
 * caller (e.g. App.tsx visibility/online handlers) can short-circuit
 * the backoff by calling `reconnect()` directly.
 *
 * On WS close, every pending waiter is rejected eagerly. Relay-level
 * `{type:"error"}` frames arriving after the handshake are surfaced as
 * a status change AND used to reject pending waiters, so the UI shows
 * the actual reason instead of a generic 8 s timeout.
 */

export type PairBootstrap = {
  pairCode: string;
  ephemeralPubKey: string;
  relayUrl: string;
};

export function readPairFromHash(): PairBootstrap | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const pairCode = params.get("pair");
  const ephemeralPubKey = params.get("k");
  const relayUrl = params.get("r");
  if (!pairCode || !ephemeralPubKey || !relayUrl) return null;
  return { pairCode, ephemeralPubKey, relayUrl };
}

export type Status =
  | { state: "idle" }
  | { state: "connecting" }
  | { state: "pairing" }
  | { state: "ready" }
  | { state: "error"; reason: string };

const REQUEST_TIMEOUT_MS = 8000;
// Exported (and mutable) so the lifecycle tests can shrink the backoff
// to milliseconds — Node's WebCrypto stalls under vitest fake timers,
// so the suite runs on real timers.
export const RECONNECT_DELAYS_MS = [2000, 4000, 8000, 16000];

// Distributive Omit — preserves discriminant + variant fields when
// applied to a union. `Omit<Payload, "requestId">` on its own
// collapses to the common base and loses e.g. `goalId`.
type DistributiveOmit<T, K extends keyof T> = T extends T
  ? Omit<T, K>
  : never;

type RequestPayload = DistributiveOmit<Payload, "requestId">;

type Waiter = {
  resolve: (p: Payload) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class PhoneRelay {
  private ws: WebSocket | null = null;
  private sharedKey: CryptoKey | null = null;
  private pending = new Map<string, Waiter>();
  private nextRequestId = 0;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  // Pending connect() caller; settled on first bind or relay-level error.
  private bootWaiter: {
    resolve: () => void;
    reject: (e: Error) => void;
  } | null = null;
  status: Status = { state: "idle" };
  private onStatus: (s: Status) => void;
  readonly pairCode: string;
  private readonly ephemeralPubKey: string;
  private readonly relayUrl: string;

  constructor(boot: PairBootstrap, onStatus: (s: Status) => void) {
    this.pairCode = boot.pairCode;
    this.ephemeralPubKey = boot.ephemeralPubKey;
    this.relayUrl = boot.relayUrl;
    this.onStatus = onStatus;
  }

  private set(s: Status) {
    this.status = s;
    this.onStatus(s);
    // Browser-visible debug; Playwright captures `console` messages and
    // the harness asserts on them. JSON.stringify the payload so the
    // text representation is grep-friendly (msg.text() returns
    // JSHandle@object for raw object args).
    console.log("[phone-relay]", JSON.stringify(s));
  }

  /**
   * Initial bootstrap. Resolves when the first pair-bound arrives.
   * Rejects on relay-level error (e.g. `unknown-pair`) — that's
   * unrecoverable without a fresh QR.
   *
   * Transient closes before the first bind do NOT reject — the
   * internal backoff keeps retrying and this promise settles on the
   * first attempt that binds (or hits a relay-level error).
   *
   * After this resolves, WS death triggers internal backoff retry; the
   * caller does not need to call connect() again.
   */
  async connect(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.bootWaiter = { resolve, reject };
      this.openSession().catch(() => {
        // Transient failure — the close handler scheduled a retry and
        // bootWaiter stays pending until bind or relay-level error.
      });
    });
  }

  private settleBoot(err?: Error) {
    const waiter = this.bootWaiter;
    if (!waiter) return;
    this.bootWaiter = null;
    if (err) waiter.reject(err);
    else waiter.resolve();
  }

  /**
   * Manually trigger an immediate reconnect attempt. Intended for
   * visibilitychange/online listeners — short-circuits the exponential
   * backoff so the user sees a fast recovery the moment their device
   * comes back.
   */
  reconnect(): void {
    if (this.closed) return;
    if (
      this.status.state === "ready" ||
      this.status.state === "connecting" ||
      this.status.state === "pairing"
    ) {
      return;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempt = 0;
    this.openSession().catch(() => {
      // close handler scheduled the next attempt
    });
  }

  /**
   * Stop reconnect attempts and close the WS. Used by tests; no
   * production caller today.
   */
  close(): void {
    this.closed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) this.ws.close();
    this.rejectAllPending("client closed");
    this.settleBoot(new Error("client closed"));
  }

  private scheduleReconnect(): void {
    if (this.closed) return;
    if (this.reconnectTimer) return;
    const idx = Math.min(
      this.reconnectAttempt,
      RECONNECT_DELAYS_MS.length - 1,
    );
    const delay = RECONNECT_DELAYS_MS[idx]!;
    this.reconnectAttempt++;
    console.log(
      "[phone-relay]",
      JSON.stringify({ event: "schedule-reconnect", delay, attempt: this.reconnectAttempt }),
    );
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openSession().catch(() => {
        // close handler scheduled the next attempt
      });
    }, delay);
  }

  private async openSession(): Promise<void> {
    if (this.closed) return;
    // Retire the previous socket before opening a new one. A
    // post-handshake relay error sets status to "error" WITHOUT the WS
    // closing — a reconnect() from a visibility/online listener would
    // otherwise open a second live socket while the first keeps
    // delivering to onMessage (duplicate processing, one more handler
    // per cycle). Null `this.ws` first so the old socket's close
    // handler sees itself as stale and stays quiet.
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // already closing/closed
      }
    }
    this.set({ state: "connecting" });
    // Mint a fresh ECDH keypair each attempt. The laptop re-derives
    // its sharedKey on the new phonePubKey (it dropped the bound-guard).
    const myKeys = await generateEcdhKeyPair();
    const phonePubKey = await exportPublicKey(myKeys.publicKey);
    const peerKey = await importPublicKey(this.ephemeralPubKey);
    this.sharedKey = await deriveAesKey(myKeys.privateKey, peerKey);

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(this.relayUrl);
      this.ws = ws;
      // Every handler below no-ops once this socket is no longer the
      // active one — a stale socket must never flip a healthy session's
      // status or schedule reconnects on its behalf.
      const stale = () => this.ws !== ws;
      let settled = false;
      const settle = (err?: Error) => {
        if (settled) return;
        settled = true;
        ws.removeEventListener("message", onBound);
        if (err) reject(err);
        else resolve();
      };

      ws.addEventListener("open", () => {
        if (stale()) return;
        const join: ClientMessage = {
          type: "join-pair",
          pairCode: this.pairCode,
          phonePubKey,
        };
        ws.send(JSON.stringify(join));
        this.set({ state: "pairing" });
      });

      ws.addEventListener("message", (ev) => {
        if (stale()) return;
        this.onMessage(ev);
      });

      ws.addEventListener("error", () => {
        // close handler will fire next; let it drive the reconnect.
      });

      ws.addEventListener("close", () => {
        // Settle the bootstrap promise even when the socket dies before
        // pair-bound — otherwise `await connect()` hangs forever.
        settle(new Error("connection closed before pair-bound"));
        if (stale()) return;
        this.ws = null;
        this.rejectAllPending("connection closed");
        if (this.closed) return;
        this.set({ state: "error", reason: "disconnected" });
        this.scheduleReconnect();
      });

      const onBound = (ev: MessageEvent) => {
        if (stale()) return;
        const m = JSON.parse(ev.data) as ServerMessage;
        if (m.type === "pair-bound") {
          this.set({ state: "ready" });
          this.reconnectAttempt = 0;
          settle();
          this.settleBoot();
        } else if (m.type === "error") {
          const err = new Error(m.reason);
          settle(err);
          this.settleBoot(err);
        }
      };
      ws.addEventListener("message", onBound);
    });
  }

  private async onMessage(ev: MessageEvent) {
    const m = JSON.parse(ev.data) as ServerMessage;
    if (m.type === "error") {
      // Post-handshake relay error. Surface and unblock callers — they
      // were going to time out in 8 s otherwise with a useless message.
      this.set({ state: "error", reason: m.reason });
      this.rejectAllPending(`relay: ${m.reason}`);
      return;
    }
    if (m.type !== "msg") return;
    if (!this.sharedKey) return;
    let decoded: Payload;
    try {
      decoded = await decryptJson<Payload>(this.sharedKey, m.ciphertext);
    } catch {
      // Stale envelope from a prior phone session, or the laptop is
      // mid-rederive. Drop silently; the request that's waiting will
      // either re-arrive with the new key or time out.
      return;
    }
    const waiter = this.pending.get(decoded.requestId);
    if (waiter) {
      this.pending.delete(decoded.requestId);
      waiter.resolve(decoded);
    }
  }

  async request<TRes extends Payload>(
    req: RequestPayload,
  ): Promise<TRes> {
    if (!this.sharedKey || !this.ws) throw new Error("not connected");
    const requestId = String(++this.nextRequestId);
    const full = { ...req, requestId } as Payload;
    const ciphertext = await encryptJson(this.sharedKey, full);
    const env: Envelope = {
      type: "msg",
      pairCode: this.pairCode,
      ciphertext,
    };
    return new Promise<TRes>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`timeout waiting for ${req.action}`));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(requestId, {
        resolve: (p) => resolve(p as TRes),
        reject,
        timer,
      });
      this.ws!.send(JSON.stringify(env));
    });
  }

  private rejectAllPending(reason: string) {
    for (const waiter of this.pending.values()) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error(reason));
    }
    this.pending.clear();
  }
}
