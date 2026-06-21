"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import QRCode from "qrcode";
import type { PairInfo } from "@/types/electron-bridge";

export function ConnectClient() {
  const [pair, setPair] = useState<PairInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    // React StrictMode runs effects twice in dev — guard so we only mint
    // one pair per /connect mount.
    if (startedRef.current) return;
    startedRef.current = true;
    if (!window.app) {
      setError(
        "This page is open in a regular browser, not in the Electron window. The QR can only be generated inside the app.",
      );
      return;
    }
    window.app.createPair().then(setPair).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (!pair || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, pair.url, {
      width: 260,
      margin: 1,
      color: { dark: "#0f0f14", light: "#ffffff" },
    });
  }, [pair]);

  if (error) {
    return (
      <div
        className="rounded-lg border bg-white px-5 py-4 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        {error}
      </div>
    );
  }
  if (!pair) {
    return (
      <div
        className="rounded-lg border bg-white px-5 py-4 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        Minting pair code…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section
        className="flex flex-col items-center gap-4 rounded-lg border bg-white p-6 md:flex-row md:items-start"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        <div
          className="rounded-md border p-3"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <canvas ref={canvasRef} width={260} height={260} />
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="pb-1 text-[10px] font-medium uppercase tracking-[0.12em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Pair URL
          </div>
          <div
            className="font-mono text-xs break-all"
            style={{ color: "var(--shell-ink)" }}
          >
            {pair.url}
          </div>
          <div
            className="mt-4 pb-1 text-[10px] font-medium uppercase tracking-[0.12em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Pair code
          </div>
          <div className="font-mono text-sm">{pair.pairCode}</div>
          <button
            type="button"
            onClick={() => window.open(pair.url, "_blank", "noopener")}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ExternalLink size={13} strokeWidth={1.75} />
            Open in browser
          </button>
          <p
            className="mt-2 text-xs"
            style={{ color: "var(--shell-muted)" }}
          >
            Opens the phone view in your default browser — useful for
            testing without a phone.
          </p>
        </div>
      </section>

      <section
        className="rounded-lg border bg-white px-5 py-4 text-sm leading-relaxed"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        <div
          className="pb-1 text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--shell-muted)" }}
        >
          What this code does
        </div>
        <p>
          The phone scans this code, exchanges a key with this laptop through
          the relay, and sends future assessments encrypted with that key.
          The relay forwards opaque bytes only. Assessments land in this
          laptop&rsquo;s local database.
        </p>
        <p className="mt-2">
          The code is good for as long as this app is running. If you quit
          and reopen, you&rsquo;ll need to scan a fresh one.
        </p>
      </section>
    </div>
  );
}
