import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }

  interface User {
    // Only populated transiently on the object authorize() returns, read once by the jwt
    // callback on initial sign-in — never persisted on the User model itself.
    rememberMe?: boolean;
    ip?: string | null;
    userAgent?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    sessionId?: string;
  }
}
