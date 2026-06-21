import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import type { ClientMessage, ServerMessage } from "@iep/protocol";
import { createRelay, type Relay } from "./relay.js";

/**
 * Integration suite — a real relay on an ephemeral port, real WS
 * clients. Timers (grace window, pending-pair TTL) are shrunk to keep
 * the suite fast.
 */

const GRACE_MS = 150;
const PENDING_TTL_MS = 250;

class Client {
  private ws: WebSocket;
  private queue: ServerMessage[] = [];
  private waiters: Array<(m: ServerMessage) => void> = [];
  closedByServer: Promise<void>;

  constructor(port: number) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`);
    this.ws.on("message", (data) => {
      const m = JSON.parse(data.toString()) as ServerMessage;
      const waiter = this.waiters.shift();
      if (waiter) waiter(m);
      else this.queue.push(m);
    });
    this.closedByServer = new Promise((resolve) =>
      this.ws.on("close", () => resolve()),
    );
  }

  async ready(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((resolve, reject) => {
      this.ws.once("open", () => resolve());
      this.ws.once("error", reject);
    });
  }

  send(m: ClientMessage): void {
    this.ws.send(JSON.stringify(m));
  }

  next(timeoutMs = 2000): Promise<ServerMessage> {
    const queued = this.queue.shift();
    if (queued) return Promise.resolve(queued);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("timed out waiting for server message")),
        timeoutMs,
      );
      this.waiters.push((m) => {
        clearTimeout(timer);
        resolve(m);
      });
    });
  }

  close(): void {
    this.ws.close();
  }
}

let relay: Relay | null = null;
const clients: Client[] = [];

async function startRelay(): Promise<number> {
  relay = createRelay({
    port: 0,
    graceMs: GRACE_MS,
    pendingPairTtlMs: PENDING_TTL_MS,
    pingMs: 60_000, // out of the way for these tests
  });
  return relay.listening;
}

async function laptop(port: number, deviceId: string): Promise<Client> {
  const c = new Client(port);
  clients.push(c);
  await c.ready();
  c.send({ type: "register", deviceId });
  expect((await c.next()).type).toBe("registered");
  return c;
}

async function phone(port: number, pairCode: string): Promise<Client> {
  const c = new Client(port);
  clients.push(c);
  await c.ready();
  c.send({ type: "join-pair", pairCode, phonePubKey: "phone-pub-key" });
  return c;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(async () => {
  for (const c of clients.splice(0)) c.close();
  await relay?.close();
  relay = null;
});

describe("relay", () => {
  it("registers, pairs, and forwards envelopes both ways", async () => {
    const port = await startRelay();
    const lap = await laptop(port, "device-1");

    lap.send({ type: "create-pair", pairCode: "AAAAAA", ephemeralPubKey: "k" });
    expect((await lap.next()).type).toBe("pair-pending");

    const ph = await phone(port, "AAAAAA");
    expect((await ph.next()).type).toBe("pair-bound");
    const joined = await lap.next();
    expect(joined).toMatchObject({
      type: "phone-joined",
      pairCode: "AAAAAA",
      phonePubKey: "phone-pub-key",
    });

    ph.send({ type: "msg", pairCode: "AAAAAA", ciphertext: "from-phone" });
    expect(await lap.next()).toMatchObject({
      type: "msg",
      ciphertext: "from-phone",
    });

    lap.send({ type: "msg", pairCode: "AAAAAA", ciphertext: "from-laptop" });
    expect(await ph.next()).toMatchObject({
      type: "msg",
      ciphertext: "from-laptop",
    });
  });

  it("reattaches bound pairs when the laptop re-registers within the grace window", async () => {
    const port = await startRelay();
    const lap1 = await laptop(port, "device-1");
    lap1.send({ type: "create-pair", pairCode: "BBBBBB", ephemeralPubKey: "k" });
    await lap1.next(); // pair-pending
    const ph = await phone(port, "BBBBBB");
    await ph.next(); // pair-bound
    await lap1.next(); // phone-joined

    lap1.close();
    await sleep(20); // let the server see the close, stay inside grace

    const lap2 = await laptop(port, "device-1");
    ph.send({ type: "msg", pairCode: "BBBBBB", ciphertext: "after-reattach" });
    expect(await lap2.next()).toMatchObject({
      type: "msg",
      ciphertext: "after-reattach",
    });
  });

  it("expires bound pairs after the grace window", async () => {
    const port = await startRelay();
    const lap = await laptop(port, "device-1");
    lap.send({ type: "create-pair", pairCode: "CCCCCC", ephemeralPubKey: "k" });
    await lap.next();
    const ph = await phone(port, "CCCCCC");
    await ph.next();
    await lap.next();

    lap.close();
    await sleep(GRACE_MS + 100);

    const ph2 = await phone(port, "CCCCCC");
    expect(await ph2.next()).toMatchObject({
      type: "error",
      reason: "unknown-pair",
    });
  });

  it("evicts pairs that no phone ever joins (pending TTL)", async () => {
    const port = await startRelay();
    const lap = await laptop(port, "device-1");
    lap.send({ type: "create-pair", pairCode: "DDDDDD", ephemeralPubKey: "k" });
    await lap.next();

    await sleep(PENDING_TTL_MS + 100);

    const ph = await phone(port, "DDDDDD");
    expect(await ph.next()).toMatchObject({
      type: "error",
      reason: "unknown-pair",
    });
  });

  it("a second phone joining replaces the first and the first is closed, not zombied", async () => {
    const port = await startRelay();
    const lap = await laptop(port, "device-1");
    lap.send({ type: "create-pair", pairCode: "EEEEEE", ephemeralPubKey: "k" });
    await lap.next();

    const phoneA = await phone(port, "EEEEEE");
    expect((await phoneA.next()).type).toBe("pair-bound");
    await lap.next(); // phone-joined (A)

    const phoneB = await phone(port, "EEEEEE");
    expect((await phoneB.next()).type).toBe("pair-bound");
    await lap.next(); // phone-joined (B)

    // The displaced phone sees a clean close instead of silent timeouts.
    await phoneA.closedByServer;

    // Laptop traffic routes to the new phone.
    lap.send({ type: "msg", pairCode: "EEEEEE", ciphertext: "to-current" });
    expect(await phoneB.next()).toMatchObject({
      type: "msg",
      ciphertext: "to-current",
    });
  });

  it("isolates many teachers: pairs on different laptops route independently", async () => {
    const port = await startRelay();
    const teachers = await Promise.all(
      ["device-1", "device-2", "device-3"].map(async (deviceId, i) => {
        const lap = await laptop(port, deviceId);
        const code = `TCHR0${i}`;
        lap.send({ type: "create-pair", pairCode: code, ephemeralPubKey: "k" });
        await lap.next(); // pair-pending
        const ph = await phone(port, code);
        await ph.next(); // pair-bound
        await lap.next(); // phone-joined
        return { lap, ph, code };
      }),
    );

    // Every phone's message arrives only at its own laptop.
    for (const t of teachers) {
      t.ph.send({ type: "msg", pairCode: t.code, ciphertext: `c-${t.code}` });
    }
    for (const t of teachers) {
      expect(await t.lap.next()).toMatchObject({
        type: "msg",
        ciphertext: `c-${t.code}`,
      });
    }
  });

  it("a reconnecting laptop inherits only its own orphaned pairs, never another teacher's", async () => {
    const port = await startRelay();
    // Teacher A: bound pair, then laptop drops (grace window opens).
    const lapA = await laptop(port, "device-A");
    lapA.send({ type: "create-pair", pairCode: "TEACHA", ephemeralPubKey: "k" });
    await lapA.next();
    const phA = await phone(port, "TEACHA");
    await phA.next();
    await lapA.next();
    lapA.close();
    await sleep(20);

    // Teacher B registers while A's pairs are orphaned — must inherit
    // nothing. Then A returns inside the grace window.
    const lapB = await laptop(port, "device-B");
    const lapA2 = await laptop(port, "device-A");

    // The single copy of A's phone traffic must arrive at A's new
    // socket, not at B.
    phA.send({ type: "msg", pairCode: "TEACHA", ciphertext: "for-A-only" });
    expect(await lapA2.next()).toMatchObject({
      type: "msg",
      ciphertext: "for-A-only",
    });
    await expect(lapB.next(300)).rejects.toThrow(/timed out/);
  });

  it("rejects create-pair on a code owned by another device (no cross-teacher overwrite)", async () => {
    const port = await startRelay();
    const lapA = await laptop(port, "device-A");
    lapA.send({ type: "create-pair", pairCode: "SHARED", ephemeralPubKey: "k" });
    expect((await lapA.next()).type).toBe("pair-pending");

    const lapB = await laptop(port, "device-B");
    lapB.send({ type: "create-pair", pairCode: "SHARED", ephemeralPubKey: "k" });
    expect(await lapB.next()).toMatchObject({
      type: "error",
      reason: "pair-code-taken",
    });

    // Original owner's pair still routes.
    const ph = await phone(port, "SHARED");
    expect((await ph.next()).type).toBe("pair-bound");
    expect((await lapA.next()).type).toBe("phone-joined");
  });

  it("caps live pairs per device", async () => {
    const port = await startRelay();
    const lap = await laptop(port, "device-1");
    for (let i = 0; i < 16; i++) {
      lap.send({
        type: "create-pair",
        pairCode: `CAP${String(i).padStart(3, "0")}`,
        ephemeralPubKey: "k",
      });
      expect((await lap.next()).type).toBe("pair-pending");
    }
    lap.send({ type: "create-pair", pairCode: "CAPXXX", ephemeralPubKey: "k" });
    expect(await lap.next()).toMatchObject({
      type: "error",
      reason: "too-many-pairs",
    });
  });

  it("the displaced phone's close does not detach the new phone", async () => {
    const port = await startRelay();
    const lap = await laptop(port, "device-1");
    lap.send({ type: "create-pair", pairCode: "FFFFFF", ephemeralPubKey: "k" });
    await lap.next();

    const phoneA = await phone(port, "FFFFFF");
    await phoneA.next();
    await lap.next();
    const phoneB = await phone(port, "FFFFFF");
    await phoneB.next();
    await lap.next();

    await phoneA.closedByServer;
    await sleep(20); // server processed phone A's close

    lap.send({ type: "msg", pairCode: "FFFFFF", ciphertext: "still-routed" });
    expect(await phoneB.next()).toMatchObject({
      type: "msg",
      ciphertext: "still-routed",
    });
  });
});
