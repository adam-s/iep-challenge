/**
 * The Files-tab artifact calls (P7a) — plain fetch against /api/files with the
 * persona header (multipart + binary don't ride tRPC). Downloads fetch the
 * bytes WITH auth headers, then hand the browser an object URL — a bare <a>
 * can't carry the dev persona header.
 */
interface Principal {
  readonly id: string;
  readonly kind: string;
}

const personaHeader = (principal: Principal): Record<string, string> => ({
  "x-keystone-persona": JSON.stringify(principal),
});

export async function uploadFile(
  principal: Principal,
  args: { readonly matterId: string; readonly file: File; readonly note?: string },
): Promise<void> {
  const form = new FormData();
  form.set("matterId", args.matterId);
  form.set("file", args.file);
  if (args.note !== undefined && args.note !== "") form.set("note", args.note);
  const res = await fetch("/api/files/upload", { method: "POST", headers: personaHeader(principal), body: form });
  if (!res.ok) {
    const body = (await res.json().catch(() => undefined)) as { error?: { message?: string } } | undefined;
    throw new Error(body?.error?.message ?? `upload failed (${String(res.status)})`);
  }
}

/** Fetch an authorized artifact and open it (a download for uploads, a tab for instruments). */
export async function openArtifact(principal: Principal, path: string, downloadName?: string): Promise<void> {
  const res = await fetch(path, { headers: personaHeader(principal) });
  if (!res.ok) throw new Error(`couldn’t open (${String(res.status)})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  if (downloadName !== undefined) {
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadName;
    a.click();
  } else {
    window.open(url, "_blank", "noopener");
  }
  // Give the browser a beat to consume the URL before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
