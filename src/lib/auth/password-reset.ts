import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider } from "@/lib/email";
import { forgotPasswordTemplate } from "@/lib/email/templates/forgot-password";
import { passwordResetSuccessTemplate } from "@/lib/email/templates/password-reset-success";
import { revokeAllUserSessions } from "@/lib/auth/user-sessions";

const TOKEN_TTL_MS = 60 * 60 * 1000;

// Reuses the same VerificationToken table as email verification, distinguished by an identifier
// prefix rather than a new model — keeps this additive, no schema change needed.
function resetIdentifier(email: string) {
  return `reset-password:${email}`;
}

export async function sendPasswordResetEmail(user: Pick<User, "email" | "name">): Promise<{ success: boolean }> {
  const token = randomBytes(32).toString("hex");
  const identifier = resetIdentifier(user.email);

  await prisma.verificationToken.deleteMany({ where: { identifier } });
  await prisma.verificationToken.create({
    data: { identifier, token, expires: new Date(Date.now() + TOKEN_TTL_MS) },
  });

  const resetUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/reset-password?token=${token}`;
  const { subject, html } = forgotPasswordTemplate({ name: user.name, resetUrl });

  const result = await getEmailProvider().send({ to: user.email, subject, html });
  if (!result.success) {
    console.error(`Failed to send password reset email to ${user.email}: ${result.error}`);
  }
  return { success: result.success };
}

export type ResetTokenCheck = { valid: true } | { valid: false; reason: "INVALID" | "EXPIRED" };

export async function checkPasswordResetToken(token: string): Promise<ResetTokenCheck> {
  const record = await prisma.verificationToken.findUnique({ where: { token } });
  if (!record || !record.identifier.startsWith("reset-password:")) {
    return { valid: false, reason: "INVALID" };
  }
  if (record.expires < new Date()) {
    return { valid: false, reason: "EXPIRED" };
  }
  return { valid: true };
}

export type ResetPasswordResult = "OK" | "INVALID" | "EXPIRED";

export async function resetPassword(token: string, newPassword: string): Promise<ResetPasswordResult> {
  const record = await prisma.verificationToken.findUnique({ where: { token } });
  if (!record || !record.identifier.startsWith("reset-password:")) return "INVALID";
  if (record.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { token } }).catch(() => {});
    return "EXPIRED";
  }

  const email = record.identifier.slice("reset-password:".length);
  const passwordHash = await bcrypt.hash(newPassword, 10);

  const user = await prisma.user.update({
    where: { email },
    data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
  });

  await prisma.verificationToken.delete({ where: { token } });

  // A password reset is a strong signal to kill every other active session — same practice as
  // most auth systems, and reuses the revocation mechanism already built for sign-out.
  await revokeAllUserSessions(user.id);

  const { subject, html } = passwordResetSuccessTemplate({ name: user.name });
  const result = await getEmailProvider().send({ to: user.email, subject, html });
  if (!result.success) {
    console.error(`Failed to send password reset confirmation to ${user.email}: ${result.error}`);
  }

  return "OK";
}
