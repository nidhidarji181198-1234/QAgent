"use server";

import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/current-org";
import { sendVerificationEmail } from "@/lib/auth/email-verification";
import { verifyEmailRateLimiter } from "@/lib/rate-limit";

export async function resendVerificationEmailAction(): Promise<string> {
  let userId: string;
  try {
    userId = await getCurrentUserId();
  } catch {
    return "Not authenticated.";
  }

  const rateLimit = await verifyEmailRateLimiter.check(`verify-email:${userId}`);
  if (!rateLimit.allowed) {
    return "Too many requests. Please wait a few minutes and try again.";
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return "Not authenticated.";
  if (user.emailVerified) return "OK";

  const result = await sendVerificationEmail(user);
  if (!result.success) {
    return "We couldn't send the verification email right now. Please try again in a few minutes.";
  }
  return "OK";
}
