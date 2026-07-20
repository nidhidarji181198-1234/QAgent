import { randomBytes } from "crypto";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider } from "@/lib/email";
import { verifyEmailTemplate } from "@/lib/email/templates/verify-email";
import { welcomeEmailTemplate } from "@/lib/email/templates/welcome";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export async function sendVerificationEmail(
  user: Pick<User, "id" | "email" | "name">,
): Promise<{ success: boolean }> {
  const token = randomBytes(32).toString("hex");

  await prisma.verificationToken.deleteMany({ where: { identifier: user.email } });
  await prisma.verificationToken.create({
    data: { identifier: user.email, token, expires: new Date(Date.now() + TOKEN_TTL_MS) },
  });

  const verifyUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/verify-email?token=${token}`;
  const { subject, html } = verifyEmailTemplate({ name: user.name, verifyUrl });

  const result = await getEmailProvider().send({ to: user.email, subject, html });
  if (!result.success) {
    console.error(`Failed to send verification email to ${user.email}: ${result.error}`);
  }
  return { success: result.success };
}

export type VerifyEmailResult = "OK" | "INVALID" | "EXPIRED";

export async function verifyEmailToken(token: string): Promise<VerifyEmailResult> {
  const record = await prisma.verificationToken.findUnique({ where: { token } });
  if (!record) return "INVALID";

  if (record.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { token } }).catch(() => {});
    return "EXPIRED";
  }

  const user = await prisma.user.update({
    where: { email: record.identifier },
    data: { emailVerified: new Date() },
  });

  await prisma.verificationToken.delete({ where: { token } });

  const { subject, html } = welcomeEmailTemplate({ name: user.name });
  const result = await getEmailProvider().send({ to: user.email, subject, html });
  if (!result.success) {
    console.error(`Failed to send welcome email to ${user.email}: ${result.error}`);
  }

  return "OK";
}
