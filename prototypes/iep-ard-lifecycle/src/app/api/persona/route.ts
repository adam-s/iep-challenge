import { NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { PERSONA_COOKIE } from "@/lib/rights/persona";

const setBodySchema = z.object({
  personId: z.string().uuid(),
});

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = setBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "personId (uuid) required" },
      { status: 400 },
    );
  }
  const cookieStore = await cookies();
  cookieStore.set({
    name: PERSONA_COOKIE,
    value: parsed.data.personId,
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
  // Invalidate every server-rendered page so the persona swap is visible
  // immediately and no rights-scoped data leaks across personas.
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(PERSONA_COOKIE);
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
