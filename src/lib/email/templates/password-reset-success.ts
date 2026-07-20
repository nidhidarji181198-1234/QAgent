import { baseEmailLayout } from "./base";

export function passwordResetSuccessTemplate(params: { name: string | null }) {
  const greeting = params.name ? `Hi ${params.name},` : "Hi there,";

  return {
    subject: "Your QAgent password was changed",
    html: baseEmailLayout({
      title: "Password changed",
      bodyHtml: `<p>${greeting}</p><p>Your QAgent password was just changed. If this was you, no action is needed. If you didn't make this change, please reset your password immediately and contact support.</p>`,
      ctaLabel: "Sign In",
      ctaUrl: `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/login`,
    }),
  };
}
