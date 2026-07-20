import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { loginRateLimiter } from "@/lib/rate-limit";
import { createUserSession, revokeSession, validateAndSlideSession } from "@/lib/auth/user-sessions";
import { LOCKOUT_DURATION_MS, MAX_FAILED_LOGIN_ATTEMPTS, REMEMBER_ME_TTL_MS } from "@/lib/auth/constants";
import { authConfig } from "@/lib/auth/auth.config";

export class AccountLockedError extends CredentialsSignin {
  code = "account_locked";
}

export class TooManyAttemptsError extends CredentialsSignin {
  code = "too_many_attempts";
}

const oauthProviders = [
  process.env.GITHUB_CLIENT_ID
    ? GitHub({
        clientId: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      })
    : null,
  process.env.GOOGLE_CLIENT_ID
    ? Google({
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      })
    : null,
].filter((p): p is NonNullable<typeof p> => p !== null);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt", maxAge: REMEMBER_ME_TTL_MS / 1000 },
  providers: [
    ...oauthProviders,
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        rememberMe: { label: "Remember me", type: "text" },
      },
      async authorize(credentials, request) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        const rememberMe = credentials?.rememberMe === "true";
        if (!email || !password) return null;

        const rateLimit = await loginRateLimiter.check(`login:${email.toLowerCase()}`);
        if (!rateLimit.allowed) throw new TooManyAttemptsError();

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.passwordHash) return null;

        if (user.lockedUntil && user.lockedUntil > new Date()) {
          throw new AccountLockedError();
        }

        const valid = await bcrypt.compare(password, user.passwordHash);

        if (!valid) {
          const attempts = user.failedLoginAttempts + 1;
          const locked = attempts >= MAX_FAILED_LOGIN_ATTEMPTS;
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: locked ? 0 : attempts,
              lockedUntil: locked ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null,
            },
          });
          if (locked) throw new AccountLockedError();
          return null;
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0, lockedUntil: null },
        });

        const ip = request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
        const userAgent = request?.headers.get("user-agent") ?? null;

        return { id: user.id, email: user.email, name: user.name, image: user.image, rememberMe, ip, userAgent };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      const t = token as typeof token & { sessionId?: string };

      if (user?.id) {
        t.sub = user.id;
        const created = await createUserSession({
          userId: user.id,
          rememberMe: user.rememberMe ?? false,
          ip: user.ip,
          userAgent: user.userAgent,
        });
        t.sessionId = created.id;
        return t;
      }

      const result = await validateAndSlideSession(t.sessionId);
      if (!result.valid) {
        delete t.sub;
        delete t.sessionId;
      }
      return t;
    },
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
  events: {
    async signOut(message) {
      const sessionId = "token" in message ? (message.token as { sessionId?: string } | null)?.sessionId : undefined;
      if (sessionId) {
        await revokeSession(sessionId);
      }
    },
  },
});
