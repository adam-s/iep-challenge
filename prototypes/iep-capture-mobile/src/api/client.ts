import { Platform } from "react-native";
import { DEBUG } from "../lib/debug";

// Resolve the iep-assessment dev server. In Expo Go the iOS simulator can
// reach the host's localhost; Android emulator needs 10.0.2.2. Either can be
// overridden with EXPO_PUBLIC_API_BASE_URL when running on a physical device.
function resolveBaseUrl(): string {
  const override = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (override) return override.replace(/\/$/, "");
  if (Platform.OS === "android") return "http://10.0.2.2:3002";
  return "http://localhost:3002";
}

export const baseUrl = resolveBaseUrl();

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const url = `${baseUrl}${path}`;
  DEBUG("api", `${init?.method ?? "GET"} ${url}`);
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!res.ok) {
    DEBUG("api", `error ${res.status}`, () => ({ url, body }));
    throw new ApiError(res.status, body, `${res.status} on ${path}`);
  }
  return body as T;
}
