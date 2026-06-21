/**
 * Wire format between phone (browser) and Electron (laptop), via the relay.
 * The relay only ever inspects `type` + routing fields. Encrypted payloads
 * live inside `Envelope.ciphertext` and the relay never touches them.
 */

// ---- Control plane (relay reads these) ----

export type LaptopRegister = { type: "register"; deviceId: string };
export type Registered = { type: "registered" };

export type CreatePair = {
  type: "create-pair";
  pairCode: string;
  ephemeralPubKey: string; // base64url-encoded raw P-256 public key
};
export type PairPending = { type: "pair-pending" };

export type JoinPair = {
  type: "join-pair";
  pairCode: string;
  phonePubKey: string; // base64url-encoded raw P-256 public key
};
export type PairBound = { type: "pair-bound" };

export type PhoneJoined = {
  type: "phone-joined";
  pairCode: string;
  phonePubKey: string;
};

export type RelayError = { type: "error"; reason: string };

// ---- Data plane (relay forwards verbatim) ----

export type Envelope = {
  type: "msg";
  pairCode: string;
  ciphertext: string; // base64url of (iv || gcm-ciphertext-and-tag)
};

export type ClientMessage =
  | LaptopRegister
  | CreatePair
  | JoinPair
  | Envelope;

export type ServerMessage =
  | Registered
  | PairPending
  | PairBound
  | PhoneJoined
  | RelayError
  | Envelope;

// ---- Payloads inside Envelope.ciphertext (after decrypt) ----
//
// Every request/response carries `requestId` so the phone can match a
// reply to its waiter even when two requests with the same `action`
// are in flight at once.

export type PhoneStudent = {
  id: string;
  firstName: string;
  lastName: string;
  grade: string | null;
  dateOfBirth: string | null;
};

export type PhoneGoal = {
  id: string;
  studentId: string;
  templateId: string;
  name: string;
  criterionType: string;
  criterionTarget: number;
  status: string;
  items: Array<{ instanceId: string; kind: string; config: unknown }>;
};

export type InitRequest = { action: "init-request"; requestId: string };
export type InitResponse = {
  action: "init-response";
  requestId: string;
  students: PhoneStudent[];
  goals: PhoneGoal[];
};

export type CreateResult = {
  action: "create-result";
  requestId: string;
  // Client-minted result id. The laptop persists under this id and
  // treats a re-send (phone retry after an ack was lost in transit) as
  // the same result — saves are idempotent end to end.
  resultId: string;
  goalId: string;
  values: Record<string, unknown>;
};

export type CreateResultAck = {
  action: "create-result.ack";
  requestId: string;
  ok: true;
  id: string;
};

export type Payload =
  | InitRequest
  | InitResponse
  | CreateResult
  | CreateResultAck;
