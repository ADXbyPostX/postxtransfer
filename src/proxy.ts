import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/cookie";

/**
 * Next 16 renamed `middleware` to `proxy`.
 *
 * This only checks that a session cookie is *present* — it never verifies it.
 * Verification lives in `getSession()`, next to the data it protects; doing it
 * here would mean a crypto verify on every prefetch, and a proxy that is the
 * sole gate is exactly the pattern CVE-2025-29927 punished. Treat this as a
 * fast redirect for obviously-signed-out visitors, nothing more.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = new URL("/", request.url);
  const { pathname, search } = request.nextUrl;
  url.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*", "/portal/:path*"],
};
