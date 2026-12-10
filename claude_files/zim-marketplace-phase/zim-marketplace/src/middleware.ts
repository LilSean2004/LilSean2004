import { NextResponse, type NextRequest } from "next/server";

// Edge middleware can't query the DB, so this is only a fast "has a session
// cookie" gate to avoid rendering protected shells for anonymous visitors.
// Real authentication and permission checks happen server-side in
// getCurrentUser()/requirePermission() (defense in depth, SECURITY.md).
export function middleware(req: NextRequest) {
  if (!req.cookies.get("zm_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/account/:path*", "/seller/:path*", "/admin/:path*"] };
