import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Session cookie written by the client (see lib/api.ts -> setSession).
const AUTH_COOKIE = "auth_token";

// The only publicly accessible pages. Everything else (all workspace routes
// such as /dashboard, /payroll, /people, …) requires a session.
const PUBLIC_PATHS = new Set(["/", "/login"]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname) || pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE)?.value;
  if (!token) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

// Match every page route but skip static assets, images and files with an
// extension so the root layout / favicon / JS chunks always load.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
