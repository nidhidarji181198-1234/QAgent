import type { NextAuthConfig } from "next-auth";

const PUBLIC_ROUTES = ["/login", "/register", "/verify-email", "/forgot-password", "/reset-password", "/invite"];

/**
 * Edge-safe subset of the auth config, used only by middleware. Must never import Prisma or
 * bcrypt — Prisma Client can't run on the Edge runtime that middleware executes in. The
 * authoritative check (session revocation, lockout, expiry) happens in getCurrentUserId()/
 * getCurrentOrgId(), which run in the Node.js runtime on every Server Component/Action; this
 * callback is just a cheap first line of defense that keeps middleware's redirect-to-login
 * behavior working without touching the database.
 */
export const authConfig: NextAuthConfig = {
  // Required on Vercel/most non-localhost hosts — without it Auth.js refuses to trust the
  // incoming request's Host header and throws a generic "server configuration" error on every
  // callback (e.g. /api/auth/callback/credentials), even when every other env var is correct.
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    // Without this, session.user.id is never populated (Auth.js doesn't do this by default),
    // so middleware's auth?.user?.id check below would always be false even for a valid
    // session. Duplicated verbatim in the full config in auth.ts since both need it.
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
    authorized({ request, auth }) {
      const { pathname } = request.nextUrl;
      // Exact-match for "/" (the new public marketing page) — must NOT be added to
      // PUBLIC_ROUTES itself, since that array is checked with startsWith() and every
      // pathname starts with "/", which would disable auth on the entire app.
      const isPublic = pathname === "/" || PUBLIC_ROUTES.some((route) => pathname.startsWith(route));
      if (isPublic) return true;
      return !!auth?.user?.id;
    },
  },
};
