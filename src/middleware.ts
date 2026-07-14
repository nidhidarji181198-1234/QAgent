import { auth } from "@/lib/auth/auth";
import { NextResponse } from "next/server";

const PUBLIC_ROUTES = ["/login", "/register"];

export default auth((req) => {
  const isPublic = PUBLIC_ROUTES.some((route) => req.nextUrl.pathname.startsWith(route));
  if (!req.auth && !isPublic) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    return NextResponse.redirect(loginUrl);
  }
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
