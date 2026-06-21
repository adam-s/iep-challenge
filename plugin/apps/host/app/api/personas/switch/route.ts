/**
 * /api/personas/switch — deep link that sets the persona cookie
 * + redirects to a target URL.
 *
 * Iter 39 (workflow demo quality of life). Lets a workflow card
 * link "Open as Casey →" to launch a new window already pinned
 * to the right persona. Without this, the VC has to: open new
 * window, find the persona dropdown, pick Casey, then navigate
 * to /meetings. Three steps. The deep link is one click.
 *
 * Inputs (query string):
 *   as: persona id (matches the directory)
 *   to: destination URL (defaults to /)
 *
 * Dev-only auth posture; production would gate by which persona
 * the current session can switch to.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getHost } from "@/boot";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { auth } = await getHost();
  const url = new URL(req.url);
  const personaId = url.searchParams.get("as") ?? "";
  const destination = url.searchParams.get("to") ?? "/";

  let cookieValue: string;
  try {
    cookieValue = auth.buildPersonaCookieValue(personaId);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 400 },
    );
  }

  // Destination must be a relative path — never redirect off-site.
  const safeDestination = destination.startsWith("/") ? destination : "/";
  const target = new URL(safeDestination, req.url);

  const res = NextResponse.redirect(target, { status: 303 });
  res.cookies.set(auth.cookieName, cookieValue, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
