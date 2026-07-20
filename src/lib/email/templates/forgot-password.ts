import { baseEmailLayout } from "./base";

export function forgotPasswordTemplate(params: { name: string | null; resetUrl: string }) {
  const greeting = params.name ? `Hi ${params.name},` : "Hi there,";

  return {
    subject: "Reset your QAgent password",
    html: baseEmailLayout({
      title: "Reset your password",
      bodyHtml: `<p>${greeting}</p><p>We received a request to reset your QAgent password. This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>`,
      ctaLabel: "Reset Password",
      ctaUrl: params.resetUrl,
    }),
  };
}
