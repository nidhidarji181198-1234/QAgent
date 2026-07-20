import type { EmailProvider, SendEmailParams } from "./types";

/**
 * Dev fallback used whenever no real provider is configured (no RESEND_API_KEY). Logs the email
 * to the server console so the verification/reset flows are fully exercisable without real
 * email credentials — mirrors how OAuth providers are simply omitted when unconfigured.
 */
export function createConsoleEmailProvider(): EmailProvider {
  return {
    async send({ to, subject, html }: SendEmailParams) {
      console.log(
        [
          "",
          "========== [dev email provider] ==========",
          `To: ${to}`,
          `Subject: ${subject}`,
          "--------------------------------------------",
          html,
          "============================================",
          "",
        ].join("\n"),
      );
      return { success: true };
    },
  };
}
