import { baseEmailLayout } from "./base";

export function verifyEmailTemplate(params: { name: string | null; verifyUrl: string }) {
  const greeting = params.name ? `Hi ${params.name},` : "Hi there,";

  return {
    subject: "Verify your email for QAgent",
    html: baseEmailLayout({
      title: "Verify your email",
      bodyHtml: `<p>${greeting}</p><p>Confirm this is your email address to secure your QAgent account. This link expires in 24 hours.</p>`,
      ctaLabel: "Verify Email",
      ctaUrl: params.verifyUrl,
    }),
  };
}
