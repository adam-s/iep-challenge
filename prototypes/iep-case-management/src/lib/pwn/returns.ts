export type AdminReturnEntry = {
  note: string;
  actorPersonId: string;
  at: string;
};

export function readAdminReturns(
  metadata: Record<string, unknown> | null | undefined,
): AdminReturnEntry[] {
  if (!metadata) return [];
  const raw = (metadata as { adminReturns?: unknown }).adminReturns;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (e): e is AdminReturnEntry =>
      typeof e === "object" &&
      e !== null &&
      typeof (e as AdminReturnEntry).note === "string" &&
      typeof (e as AdminReturnEntry).actorPersonId === "string" &&
      typeof (e as AdminReturnEntry).at === "string",
  );
}

export function latestAdminReturn(
  metadata: Record<string, unknown> | null | undefined,
): AdminReturnEntry | null {
  const all = readAdminReturns(metadata);
  if (all.length === 0) return null;
  return all.reduce((latest, e) =>
    new Date(e.at).getTime() > new Date(latest.at).getTime() ? e : latest,
  );
}

export function returnNotePreview(note: string, max = 60): string {
  const trimmed = note.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max - 1).trimEnd() + "…";
}
