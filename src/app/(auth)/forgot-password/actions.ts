"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { sendPasswordResetEmail } from "@/lib/auth/password-reset";
import { forgotPasswordRateLimiter } from "@/lib/rate-limit";

const emailSchema = z.string().email("Enter a valid email address");

const GENERIC_SUCCESS = "OK";

export async function requestPasswordResetAction(_prevState: string | undefined, formData: FormData) {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rateLimit = await forgotPasswordRateLimiter.check(`forgot-password:${ip}`);
  if (!rateLimit.allowed) {
    return "Too many requests. Please wait a while and try again.";
  }

  const email = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });

  // Never reveal whether an account exists — same message either way.
  if (!user || !user.passwordHash) return GENERIC_SUCCESS;

  const result = await sendPasswordResetEmail(user);
  if (!result.success) {
    return "We couldn't send the reset email right now. Please try again in a few minutes.";
  }

  return GENERIC_SUCCESS;
}
