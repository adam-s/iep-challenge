/**
 * End-to-end protocol test. Spawns two WebSocket clients against a running
 * relay (assumed at ws://localhost:8787) and walks:
 *
 *   1. laptop registers
 *   2. laptop creates a pair (generates ECDH keypair, advertises pubkey)
 *   3. phone joins (generates own keypair, advertises pubkey)
 *   4. both sides derive the same AES-GCM key
 *   5. phone encrypts an AssessmentCreate payload, sends `msg`
 *   6. laptop decrypts, validates, sends an encrypted ack
 *   7. phone decrypts the ack and we assert it round-tripped intact
 *
 * Relay is never told the keys or payload. We also assert that the bytes
 * relayed between phone and laptop are ciphertext, not plaintext.
 */

import WebSocket from "ws";
import {
  decryptJson,
  deriveAesKey,
  encryptJson,
  exportPublicKey,
  generateEcdhKeyPair,
  importPublicKey,
  newPairCode,
  type AssessmentAck,
  type AssessmentCreate,
  type ClientMessage,
  type ServerMessage,
} from "@iep/protocol";

const RELAY_URL = process.env.IEP_RELAY_URL || "ws://localhost:8787";
const TIMEOUT_MS = 5000;

function fail(msg: string): never {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

type Client = {
  ws: WebSocket;
  send: (m: ClientMessage) => void;
  waitFor: <T extends ServerMessage["type"]>(
    type: T,
  ) => Promise<Extract<ServerMessage, { type: T }>>;
};

function connect(label: string): Promise<Client> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(RELAY_URL);
    const queue: ServerMessage[] = [];
    type Waiter = {
      match: (m: ServerMessage) => boolean;
      done: (m: ServerMessage) => void;
    };
    const waiters: Waiter[] = [];

    function pump() {
      for (let i = 0; i < queue.length; ) {
        const m = queue[i]!;
        const idx = waiters.findIndex((w) => w.match(m));
        if (idx >= 0) {
          const w = waiters.splice(idx, 1)[0]!;
          queue.splice(i, 1);
          w.done(m);
        } else {
          i++;
        }
      }
    }

    const t = setTimeout(
      () => reject(new Error(`${label} connect timed out`)),
      TIMEOUT_MS,
    );
    ws.on("open", () => {
      clearTimeout(t);
      resolve({
        ws,
        send: (m) => ws.send(JSON.stringify(m)),
        waitFor: (type) =>
          new Promise((res, rej) => {
            const to = setTimeout(
              () => rej(new Error(`${label}: timeout waiting for ${type}`)),
              TIMEOUT_MS,
            );
            waiters.push({
              match: (m) => m.type === type,
              done: (m) => {
                clearTimeout(to);
                res(m as never);
              },
            });
            pump();
          }),
      });
    });
    ws.on("error", (e) => {
      clearTimeout(t);
      reject(e);
    });
    ws.on("message", (data) => {
      try {
        queue.push(JSON.parse(data.toString()) as ServerMessage);
        pump();
      } catch {
        // ignore malformed
      }
    });
  });
}

async function main() {
  console.log(`connecting to ${RELAY_URL}…`);
  const laptop = await connect("laptop");
  const phone = await connect("phone");

  // 1. laptop register
  laptop.send({ type: "register", deviceId: "test-laptop-1" });
  await laptop.waitFor("registered");
  console.log("✓ laptop registered");

  // 2. laptop creates pair, advertises ephemeral pubkey
  const laptopKeys = await generateEcdhKeyPair();
  const ephemeralPubKey = await exportPublicKey(laptopKeys.publicKey);
  const pairCode = newPairCode();
  laptop.send({ type: "create-pair", pairCode, ephemeralPubKey });
  await laptop.waitFor("pair-pending");
  console.log("✓ pair created");

  // 3. phone joins with its own pubkey
  //    (in real flow, phone reads ephemeralPubKey + pairCode from the QR;
  //    we simulate that QR scan by passing them directly here.)
  const phoneKeys = await generateEcdhKeyPair();
  const phonePubKey = await exportPublicKey(phoneKeys.publicKey);
  phone.send({ type: "join-pair", pairCode, phonePubKey });
  await phone.waitFor("pair-bound");
  const joined = await laptop.waitFor("phone-joined");
  console.log("✓ phone joined");
  if (joined.phonePubKey !== phonePubKey)
    fail("phonePubKey delivered to laptop didn't match");

  // 4. both sides derive shared AES key
  const laptopPeer = await importPublicKey(joined.phonePubKey);
  const laptopKey = await deriveAesKey(laptopKeys.privateKey, laptopPeer);
  const phonePeer = await importPublicKey(ephemeralPubKey);
  const phoneKey = await deriveAesKey(phoneKeys.privateKey, phonePeer);
  console.log("✓ both derived shared key");

  // 5. phone encrypts a payload + sends through relay
  const payload: AssessmentCreate = {
    action: "create-assessment",
    studentId: "s_alex",
    date: "2026-05-19",
    title: "Reading probe",
    score: "92 wcpm",
    notes: "above benchmark",
  };
  const ciphertext = await encryptJson(phoneKey, payload);
  phone.send({ type: "msg", pairCode, ciphertext });

  // 6. laptop receives forwarded envelope
  const envelope = await laptop.waitFor("msg");
  if (envelope.ciphertext !== ciphertext) fail("ciphertext mutated in transit");
  if (envelope.ciphertext.includes("Reading probe"))
    fail("relay forwarded plaintext (!?)");
  const decrypted = await decryptJson<AssessmentCreate>(
    laptopKey,
    envelope.ciphertext,
  );
  if (
    decrypted.action !== "create-assessment" ||
    decrypted.studentId !== payload.studentId ||
    decrypted.title !== payload.title ||
    decrypted.score !== payload.score
  )
    fail("decrypted payload didn't match original");
  console.log("✓ laptop decrypted payload");

  // 7. laptop sends encrypted ack, phone decrypts
  const ack: AssessmentAck = {
    action: "create-assessment.ack",
    ok: true,
    id: "fake-row-id",
  };
  const ackCipher = await encryptJson(laptopKey, ack);
  laptop.send({ type: "msg", pairCode, ciphertext: ackCipher });
  const ackEnv = await phone.waitFor("msg");
  const ackBack = await decryptJson<AssessmentAck>(phoneKey, ackEnv.ciphertext);
  if (ackBack.id !== ack.id) fail("ack id didn't round-trip");
  console.log("✓ phone decrypted ack");

  laptop.ws.close();
  phone.ws.close();
  console.log("\nPASS: full pair + encrypted round-trip works");
  process.exit(0);
}

main().catch((e) => fail(e.message ?? String(e)));
