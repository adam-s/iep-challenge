import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PhoneRelay, RECONNECT_DELAYS_MS, type Status } from "./relay";

/**
 * Unit tests for the phone relay's socket lifecycle, with a scripted
 * fake WebSocket. Everything else is real — Node's WebCrypto stalls
 * under vitest fake timers, so the suite runs on real timers with the
 * backoff table shrunk to milliseconds. These pin the three lifecycle
 * bugs that bit in review:
 *   - a post-handshake relay error + reconnect() must retire the old
 *     socket instead of leaving two live ones attached
 *   - a stale socket's close must not flip a healthy session's status
 *     or schedule reconnects
 *   - connect() must survive a transient close before pair-bound and
 *     settle on the first attempt that binds
 */

class FakeWS {
  static instances: FakeWS[] = [];
  url: string;
  closeCalled = false;
  sent: string[] = [];
  private listeners = new Map<string, Set<(ev: unknown) => void>>();

  constructor(url: string) {
    this.url = url;
    FakeWS.instances.push(this);
  }

  addEventListener(type: string, fn: (ev: unknown) => void) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: (ev: unknown) => void) {
    this.listeners.get(type)?.delete(fn);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.closeCalled = true;
    this.emitClose();
  }

  // ---- test hooks ----

  emit(type: string, ev: unknown) {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn(ev);
  }

  emitOpen() {
    this.emit("open", {});
  }

  emitMessage(payload: unknown) {
    this.emit("message", { data: JSON.stringify(payload) });
  }

  private closed = false;
  emitClose() {
    if (this.closed) return;
    this.closed = true;
    this.emit("close", {});
  }
}

const BOOT = {
  pairCode: "ABCDEF",
  ephemeralPubKey: "ignored-by-fake",
  relayUrl: "ws://fake",
};

// The phone derives an AES key from the QR's public key before opening
// the socket, so the fake bootstrap needs a real exported P-256 key.
async function realPubKey(): Promise<string> {
  const { generateEcdhKeyPair, exportPublicKey } = await import(
    "@iep/protocol"
  );
  const kp = await generateEcdhKeyPair();
  return exportPublicKey(kp.publicKey);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Let async crypto + socket callbacks settle. WebCrypto runs on the
// libuv threadpool, so this needs real (small) sleeps — a microtask
// pump can spin to completion before the keygen ever lands.
async function flush(rounds = 20) {
  for (let i = 0; i < rounds; i++) {
    await sleep(2);
  }
}

let statuses: Status[] = [];

function makeRelay(pubKey: string): PhoneRelay {
  return new PhoneRelay(
    { ...BOOT, ephemeralPubKey: pubKey },
    (s) => statuses.push(s),
  );
}

async function bindSession(ws: FakeWS) {
  ws.emitOpen();
  await flush();
  ws.emitMessage({ type: "pair-bound" });
  await flush();
}

const REAL_DELAYS = [...RECONNECT_DELAYS_MS];

beforeEach(() => {
  FakeWS.instances = [];
  statuses = [];
  vi.stubGlobal("WebSocket", FakeWS);
  // Shrink the backoff so reconnect paths run in milliseconds.
  RECONNECT_DELAYS_MS.fill(10);
});

afterEach(() => {
  RECONNECT_DELAYS_MS.splice(0, RECONNECT_DELAYS_MS.length, ...REAL_DELAYS);
  vi.unstubAllGlobals();
});

describe("PhoneRelay lifecycle", () => {
  it("connects, joins the pair, and resolves connect() on pair-bound", async () => {
    const relay = makeRelay(await realPubKey());
    const connected = relay.connect();
    await flush();

    expect(FakeWS.instances).toHaveLength(1);
    const ws = FakeWS.instances[0]!;
    await bindSession(ws);

    expect(JSON.parse(ws.sent[0]!)).toMatchObject({
      type: "join-pair",
      pairCode: "ABCDEF",
    });
    await expect(connected).resolves.toBeUndefined();
    expect(relay.status.state).toBe("ready");
  });

  it("keeps connect() pending across a transient close and settles on the retry that binds", async () => {
    const relay = makeRelay(await realPubKey());
    let settled = false;
    const connected = relay.connect().finally(() => {
      settled = true;
    });
    await flush();

    const ws1 = FakeWS.instances[0]!;
    ws1.emitOpen();
    await flush();
    ws1.emitClose(); // dies before pair-bound
    await flush();

    expect(settled).toBe(false); // no terminal error for a blip
    // Surfaced as a disconnected state before the (shrunk) backoff
    // kicked the retry off — by now the retry may already be running.
    expect(statuses.some((s) => s.state === "error")).toBe(true);

    await sleep(30); // first backoff step (shrunk to 10ms)
    await flush();
    expect(FakeWS.instances).toHaveLength(2);

    await bindSession(FakeWS.instances[1]!);
    await expect(connected).resolves.toBeUndefined();
    expect(relay.status.state).toBe("ready");
  });

  it("rejects connect() on a relay-level error (unrecoverable without a fresh QR)", async () => {
    const relay = makeRelay(await realPubKey());
    const connected = relay.connect();
    // Attach a handler before the rejection fires so Node doesn't flag
    // the window between reject and the assertion as unhandled.
    connected.catch(() => {});
    await flush();

    const ws = FakeWS.instances[0]!;
    ws.emitOpen();
    await flush();
    ws.emitMessage({ type: "error", reason: "unknown-pair" });
    await flush();

    await expect(connected).rejects.toThrow("unknown-pair");
  });

  it("reconnect() after a post-handshake relay error retires the old socket", async () => {
    const relay = makeRelay(await realPubKey());
    const connected = relay.connect();
    await flush();
    const ws1 = FakeWS.instances[0]!;
    await bindSession(ws1);
    await connected;

    // Relay error arrives WITHOUT the socket closing.
    ws1.emitMessage({ type: "error", reason: "unknown-pair" });
    await flush();
    expect(relay.status.state).toBe("error");
    expect(ws1.closeCalled).toBe(false);

    // visibilitychange/online handler path.
    relay.reconnect();
    await flush();

    // Exactly one new socket, and the old one was explicitly closed —
    // no second live socket double-processing messages.
    expect(FakeWS.instances).toHaveLength(2);
    expect(ws1.closeCalled).toBe(true);
  });

  it("a stale socket's close does not clobber the new session or schedule reconnects", async () => {
    const relay = makeRelay(await realPubKey());
    const connected = relay.connect();
    await flush();
    const ws1 = FakeWS.instances[0]!;
    await bindSession(ws1);
    await connected;

    ws1.emitMessage({ type: "error", reason: "unknown-pair" });
    await flush();
    relay.reconnect();
    await flush();
    const ws2 = FakeWS.instances[1]!;
    await bindSession(ws2);
    expect(relay.status.state).toBe("ready");

    // The displaced socket finally closes (e.g. server-side teardown).
    ws1.emitClose();
    await flush();

    // Healthy session untouched, no reconnect churn.
    expect(relay.status.state).toBe("ready");
    await sleep(60); // several shrunk backoff steps
    await flush();
    expect(FakeWS.instances).toHaveLength(2);
  });
});
