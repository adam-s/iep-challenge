import { createRelay } from "./relay.js";

/**
 * Env-configured entry point. All relay logic lives in relay.ts
 * (`createRelay`) so the integration suite can run a real instance on
 * an ephemeral port.
 */

createRelay({
  port: Number(process.env.PORT ?? 8787),
  // When set, serve the SPA's built `dist/` over plain HTTP from the same
  // origin as the WebSocket. In prod this collapses the App Runner service
  // to a single endpoint covering both the SPA and the relay.
  staticDir: process.env.IEP_STATIC_DIR,
  // Keep bound pairs alive this long after the laptop's WS closes. If the
  // same deviceId re-registers within the window, the new socket
  // reattaches to the existing pair entries and the phone never notices.
  // Default 10 min — long enough to survive a closed laptop lid between
  // class periods, not just an ALB blip.
  graceMs: process.env.IEP_RELAY_GRACE_MS
    ? Number(process.env.IEP_RELAY_GRACE_MS)
    : undefined,
  // WS ping interval. Must stay well under the AWS ALB idle-timeout
  // (~60s default) so the connection survives quiet periods.
  pingMs: process.env.IEP_RELAY_PING_MS
    ? Number(process.env.IEP_RELAY_PING_MS)
    : undefined,
  pendingPairTtlMs: process.env.IEP_RELAY_PENDING_TTL_MS
    ? Number(process.env.IEP_RELAY_PENDING_TTL_MS)
    : undefined,
  maxPairsPerDevice: process.env.IEP_RELAY_MAX_PAIRS
    ? Number(process.env.IEP_RELAY_MAX_PAIRS)
    : undefined,
});
