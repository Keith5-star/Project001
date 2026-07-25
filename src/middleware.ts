import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Protect admin routes
  if (path.startsWith("/admin")) {
    const tokenCookie = request.cookies.get("token");
    const token = tokenCookie?.value;

    if (!token) {
      // Redirect to login page if no token is found
      return NextResponse.redirect(new URL(`/login?redirect=${encodeURIComponent(path)}`, request.url));
    }

    // Inspect JWT payload without verifying signature (full verification done in API routes)
    try {
      const parts = token.split(".");
      if (parts.length === 3) {
        // Decode base64url payload
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split("")
            .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
            .join("")
        );
        const payload = JSON.parse(jsonPayload);

        if (payload.role !== "ADMIN") {
          // Non-admin trying to access admin panel
          return NextResponse.redirect(new URL("/", request.url));
        }
      } else {
        return NextResponse.redirect(new URL(`/login?redirect=${encodeURIComponent(path)}`, request.url));
      }
    } catch (e) {
      return NextResponse.redirect(new URL(`/login?redirect=${encodeURIComponent(path)}`, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
