import { Resend } from "resend";
import type { EmailProvider, SendEmailParams } from "./types";

export function createResendEmailProvider(apiKey: string, from: string): EmailProvider {
  const resend = new Resend(apiKey);

  return {
    async send({ to, subject, html }: SendEmailParams) {
      const { error } = await resend.emails.send({ from, to, subject, html });
      if (error) return { success: false, error: error.message };
      return { success: true };
    },
  };
}
