const WebSocket = require("ws");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const RELAY_URL = process.env.IEP_RELAY_URL || "ws://localhost:8787";
const NEXT_INTERNAL_URL =
  process.env.IEP_NEXT_INTERNAL_URL || "http://localhost:3030";
const RECONNECT_MS = 2000;

/**
 * Electron's side of the relay protocol. Holds the active pair (if any),
 * decrypts incoming envelopes, dispatches by payload `action`, and encrypts
 * the reply. Crypto helpers + message types come from @iep/protocol —
 * imported lazily because main.cjs is CommonJS and @iep/protocol is ESM.
 */

function loadOrMintDeviceId(userDataDir) {
  const file = path.join(userDataDir, "device-id");
  try {
    return fs.readFileSync(file, "utf8").trim();
  } catch {
    const id = crypto.randomUUID();
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(file, id, "utf8");
    return id;
  }
}

async function start({ userDataDir, onStatus }) {
  const protocol = await import("@iep/protocol/crypto");
  const { DEBUG } = await import("@iep/debug");
  const deviceId = loadOrMintDeviceId(userDataDir);

  // Pair state lives only in memory for now — new QR per Electron launch.
  // Persistent pairs come in a follow-up pass with a `pairs` table.
  // Multiple concurrent pairs are supported: each phone session keeps its
  // own entry, keyed by pairCode.
  //
  // When the WS reconnects (ALB blip, wifi flap), this side does not
  // need to re-advertise bound pairs — the relay holds them across a
  // 30 s grace window keyed on `deviceId`, and the next `register`
  // reattaches the new socket. The shared key in memory is unchanged.
  let ws = null;
  let reconnectTimer = null;
  let closed = false;
  const pairs = new Map(); // pairCode → { privateKey, ephemeralPubKey, sharedKey, bound }

  function safeSend(payload) {
    if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload));
  }

  async function handleEnvelope(envelope) {
    const pair = pairs.get(envelope.pairCode);
    if (!pair) {
      DEBUG("pair-lifecycle", "laptop-envelope-unknown-pair", () => ({
        pairCode: envelope.pairCode,
      }));
      return;
    }
    if (!pair.sharedKey) {
      // Race: the phone got `pair-bound` from the relay and started sending
      // msgs before our async key derivation finished. Queue and drain
      // when onPhoneJoined completes.
      (pair.envelopeQueue ||= []).push(envelope);
      return;
    }
    let decoded;
    try {
      decoded = await protocol.decryptJson(pair.sharedKey, envelope.ciphertext);
    } catch (e) {
      // Stale envelope from a prior phone session (encrypted with the
      // pre-rejoin sharedKey). Log + drop; the phone will retry with the
      // fresh key on its next request.
      DEBUG("pair-lifecycle", "laptop-decrypt-failed", () => ({
        pairCode: envelope.pairCode,
        reason: String(e),
      }));
      return;
    }

    let reply;
    const { requestId } = decoded;
    switch (decoded.action) {
      case "init-request": {
        const res = await fetch(`${NEXT_INTERNAL_URL}/api/internal/init`);
        if (!res.ok) throw new Error(`init fetch ${res.status}`);
        const { students, goals } = await res.json();
        reply = { action: "init-response", requestId, students, goals };
        break;
      }
      case "create-result": {
        const res = await fetch(`${NEXT_INTERNAL_URL}/api/internal/results`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            // Phone-minted id makes retried sends idempotent — the
            // results endpoint returns the existing row on a replay.
            id: decoded.resultId,
            goalId: decoded.goalId,
            values: decoded.values,
          }),
        });
        if (!res.ok) throw new Error(`result POST ${res.status}`);
        const { id, studentId } = await res.json();
        reply = { action: "create-result.ack", requestId, ok: true, id };
        onStatus?.({
          state: "result-saved",
          id,
          studentId,
          goalId: decoded.goalId,
        });
        break;
      }
      default:
        return;
    }

    const ciphertext = await protocol.encryptJson(pair.sharedKey, reply);
    safeSend({ type: "msg", pairCode: envelope.pairCode, ciphertext });
  }

  async function onPhoneJoined(m) {
    const pair = pairs.get(m.pairCode);
    if (!pair) return;
    const wasBound = pair.bound;
    // Clear the old key so any envelopes arriving during re-derive
    // queue instead of being decrypted with stale material.
    pair.sharedKey = null;
    // Drop any envelopes queued under the prior phone session — they
    // were encrypted with the prior sharedKey and won't decrypt now.
    pair.envelopeQueue = undefined;
    const peerKey = await protocol.importPublicKey(m.phonePubKey);
    pair.sharedKey = await protocol.deriveAesKey(pair.privateKey, peerKey);
    pair.bound = true;
    onStatus?.({ state: "pair-bound", pairCode: m.pairCode });
    DEBUG(
      "pair-lifecycle",
      wasBound ? "laptop-phone-rejoined" : "laptop-phone-joined",
      () => ({
        pairCode: m.pairCode,
        queuedEnvelopes: pair.envelopeQueue?.length ?? 0,
      }),
    );
    // Drain any envelopes that arrived during key derivation.
    const queued = pair.envelopeQueue;
    pair.envelopeQueue = undefined;
    if (queued) {
      for (const env of queued) {
        await handleEnvelope(env).catch((e) =>
          onStatus?.({ state: "error", reason: String(e) }),
        );
      }
    }
  }

  function onWsMessage(data) {
    let m;
    try {
      m = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (m.type === "registered") {
      onStatus?.({ state: "connected", deviceId });
    } else if (m.type === "phone-joined") {
      onPhoneJoined(m).catch((e) =>
        onStatus?.({ state: "error", reason: String(e) }),
      );
    } else if (m.type === "msg") {
      handleEnvelope(m).catch((e) =>
        onStatus?.({ state: "error", reason: String(e) }),
      );
    }
  }

  function connect() {
    if (closed) return;
    onStatus?.({ state: "connecting", url: RELAY_URL });
    ws = new WebSocket(RELAY_URL);

    ws.on("open", () => {
      safeSend({ type: "register", deviceId });
      // Re-advertise pending (not-yet-bound) pairs so any phone that
      // hadn't joined before the disconnect can still join. Bound pairs
      // are reattached by the relay's grace window on `register`, so
      // they need nothing from us here.
      for (const [pairCode, pair] of pairs) {
        if (!pair.bound) {
          safeSend({
            type: "create-pair",
            pairCode,
            ephemeralPubKey: pair.ephemeralPubKey,
          });
        }
      }
      DEBUG("pair-lifecycle", "laptop-ws-open", () => ({
        deviceId,
        pendingPairs: [...pairs.values()].filter((p) => !p.bound).length,
        boundPairs: [...pairs.values()].filter((p) => p.bound).length,
      }));
    });
    ws.on("message", onWsMessage);
    ws.on("close", () => {
      onStatus?.({ state: "disconnected" });
      ws = null;
      if (!closed) reconnectTimer = setTimeout(connect, RECONNECT_MS);
    });
    ws.on("error", () => {
      // emitted before close; swallow to keep logs clean
    });
  }

  connect();

  return {
    deviceId,
    async createPair({ webBaseUrl, relayPublicUrl }) {
      // Only one pending QR at a time: drop pairs no phone ever joined
      // so regenerating the QR over a long Electron session doesn't
      // grow this map (and the relay's) without bound. Bound pairs are
      // live phone sessions and stay.
      for (const [code, pair] of pairs) {
        if (!pair.bound) pairs.delete(code);
      }
      const kp = await protocol.generateEcdhKeyPair();
      const ephemeralPubKey = await protocol.exportPublicKey(kp.publicKey);
      const pairCode = protocol.newPairCode();
      pairs.set(pairCode, {
        privateKey: kp.privateKey,
        ephemeralPubKey,
        sharedKey: null,
        bound: false,
      });
      safeSend({ type: "create-pair", pairCode, ephemeralPubKey });
      DEBUG("pair-lifecycle", "laptop-create-pair", () => ({
        pairCode,
        deviceId,
      }));
      const url =
        `${webBaseUrl}#pair=${encodeURIComponent(pairCode)}` +
        `&k=${encodeURIComponent(ephemeralPubKey)}` +
        `&r=${encodeURIComponent(relayPublicUrl)}`;
      return { pairCode, ephemeralPubKey, url };
    },
    // Close the active WS so the existing 2-second reconnect loop
    // re-establishes it. Models a real-world network-change event
    // (laptop sleep/wake, wifi flap, ALB target-drain). Used by the
    // phone-e2e harness to exercise the relay's grace window without
    // waiting on a real ALB idle-timeout.
    simulateDisconnect() {
      DEBUG("pair-lifecycle", "laptop-simulate-disconnect", () => ({
        deviceId,
      }));
      if (ws) ws.close();
    },
    stop() {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    },
  };
}

module.exports = { start };
