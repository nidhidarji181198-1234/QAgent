import { createResendEmailProvider } from "./resend";
import { createConsoleEmailProvider } from "./console";
import type { EmailProvider } from "./types";

let cached: EmailProvider | null = null;

export function getEmailProvider(): EmailProvider {
  if (cached) return cached;

  cached =
    process.env.RESEND_API_KEY && process.env.EMAIL_FROM
      ? createResendEmailProvider(process.env.RESEND_API_KEY, process.env.EMAIL_FROM)
      : createConsoleEmailProvider();

  return cached;
}

export type { EmailProvider, SendEmailParams } from "./types";
