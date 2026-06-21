// FIFO offline queue for /api/interactions saves.
//
// Why this exists: in-classroom wifi is famously bad; a save that disappears
// because the simulator was offline mid-tap is a trust-destroying event.
// Every successful UI save first goes to this queue (and into the optimistic
// TanStack cache), then the queue drains in the background once /api/health
// is reachable. Cold-start replay handles "user closed the app while offline."
//
// Invariants:
//   - Items persist to AsyncStorage under STORAGE_KEY in insertion order.
//   - Drain runs sequentially — never two POSTs in flight from the same queue.
//   - On HTTP 4xx (validation), the item is dropped + the error is surfaced
//     to the subscriber. On network failure or 5xx, the item stays in queue.
//   - subscribers() is called on every queue mutation so React can show "N
//     pending" without polling.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch, ApiError } from "../api/client";
import { DEBUG } from "./debug";
import type { SaveInteractionInput } from "./types";

const STORAGE_KEY = "iep.offlineQueue.v1";

export type QueuedSave = {
  id: string; // client-side id (timestamp + random) for dedupe + UI keys
  enqueuedAt: string; // ISO
  attempts: number;
  input: SaveInteractionInput;
  lastError?: string;
};

type Listener = (snapshot: QueueSnapshot) => void;

export type QueueSnapshot = {
  items: QueuedSave[];
  draining: boolean;
};

let memoryQueue: QueuedSave[] = [];
let draining = false;
let loaded = false;
const listeners = new Set<Listener>();

function emit() {
  const snapshot: QueueSnapshot = { items: [...memoryQueue], draining };
  for (const l of listeners) l(snapshot);
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(memoryQueue));
  } catch (e) {
    DEBUG("offline-queue.persist", "AsyncStorage write failed", () => ({ e: String(e) }));
  }
}

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as QueuedSave[];
      if (Array.isArray(parsed)) memoryQueue = parsed;
    }
  } catch (e) {
    DEBUG("offline-queue.load", "AsyncStorage read failed", () => ({ e: String(e) }));
  }
  emit();
}

function nextId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function enqueueSave(
  input: SaveInteractionInput,
): Promise<QueuedSave> {
  await ensureLoaded();
  const item: QueuedSave = {
    id: nextId(),
    enqueuedAt: new Date().toISOString(),
    attempts: 0,
    input,
  };
  memoryQueue.push(item);
  await persist();
  emit();
  DEBUG("offline-queue", "enqueued", () => ({ id: item.id, size: memoryQueue.length }));
  return item;
}

export type DrainResult = {
  succeeded: number;
  dropped: number; // 4xx validation failures
  remaining: number; // network/5xx still queued
};

export type DrainHandlers = {
  onSuccess?: (item: QueuedSave, response: { interaction: { id: string } }) => void;
  onDrop?: (item: QueuedSave, error: ApiError) => void;
};

export async function drainQueue(handlers: DrainHandlers = {}): Promise<DrainResult> {
  await ensureLoaded();
  if (draining) {
    return { succeeded: 0, dropped: 0, remaining: memoryQueue.length };
  }
  draining = true;
  emit();

  let succeeded = 0;
  let dropped = 0;

  try {
    while (memoryQueue.length > 0) {
      const head = memoryQueue[0];
      head.attempts += 1;
      try {
        const response = await apiFetch<{ interaction: { id: string } }>(
          "/api/interactions",
          { method: "POST", body: JSON.stringify(head.input) },
        );
        memoryQueue.shift();
        succeeded += 1;
        await persist();
        emit();
        handlers.onSuccess?.(head, response);
      } catch (e) {
        if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
          memoryQueue.shift();
          dropped += 1;
          await persist();
          emit();
          handlers.onDrop?.(head, e);
        } else {
          head.lastError = e instanceof Error ? e.message : String(e);
          await persist();
          emit();
          DEBUG("offline-queue.drain", "transient failure, stopping", () => ({
            id: head.id,
            attempts: head.attempts,
            error: head.lastError,
          }));
          break;
        }
      }
    }
  } finally {
    draining = false;
    emit();
  }

  return { succeeded, dropped, remaining: memoryQueue.length };
}

export async function getSnapshot(): Promise<QueueSnapshot> {
  await ensureLoaded();
  return { items: [...memoryQueue], draining };
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  void ensureLoaded();
  return () => {
    listeners.delete(listener);
  };
}

// Test-only escape hatch. Not used by production code.
export async function __resetForTest(): Promise<void> {
  memoryQueue = [];
  draining = false;
  loaded = false;
  listeners.clear();
  await AsyncStorage.removeItem(STORAGE_KEY);
}
