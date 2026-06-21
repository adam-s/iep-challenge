export function field(data: FormData, name: string): string | undefined {
  const v = data.get(name);
  if (typeof v !== "string") return undefined;
  const trimmed = v.trim();
  return trimmed === "" ? undefined : trimmed;
}

export function requiredField(data: FormData, name: string): string {
  const v = field(data, name);
  if (!v) throw new Error(`${name} is required`);
  return v;
}
