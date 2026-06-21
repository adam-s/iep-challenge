/**
 * Next middleware — iter 75.
 *
 * Sole purpose: stamp the request pathname onto an `x-pathname`
 * header so the root layout can read it via `headers()` to drive the
 * sidebar's active-item highlight. Next does not expose the
 * matched pathname to RSC layouts directly; middleware-rewrite is
 * the documented pattern (see Next.js docs: "Reading request
 * pathname in layouts").
 *
 * No auth, no redirect, no rewrite of the URL itself — only a
 * header injection on the cloned request, then pass-through.
 */
import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    // Run on every page request but skip Next internals + static assets.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|api/).*)",
  ],
};
