// Debug — single API, console-only on RN. Mirrors the shape of
// iep-assessment's DEBUG so cross-app log lines have the same prefix.
//
//   DEBUG('location', 'message', () => ({ data }))
//
// Lazy data factory keeps off-mode free.

const ENABLED =
  (process.env.EXPO_PUBLIC_DEBUG_LOGGING ?? "true").toLowerCase() === "true";

export function DEBUG(
  location: string,
  message: string,
  data?: () => Record<string, unknown>,
): void {
  if (!ENABLED) return;
  const ts = new Date().toISOString();
  if (data) {
    console.log(`${ts} [${location}] ${message}`, data());
  } else {
    console.log(`${ts} [${location}] ${message}`);
  }
}
