import { baseEmailLayout } from "./base";

export function welcomeEmailTemplate(params: { name: string | null }) {
  const greeting = params.name ? `Welcome, ${params.name}!` : "Welcome!";

  return {
    subject: "Welcome to QAgent",
    html: baseEmailLayout({
      title: greeting,
      bodyHtml: `<p>Your email is verified and your account is ready. QAgent connects to your own AI provider, so nothing here ever uses a shared or metered key — you're always in control of your usage and cost.</p><p>Jump back in and pick up where you left off.</p>`,
      ctaLabel: "Go to Dashboard",
      ctaUrl: `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/dashboard`,
    }),
  };
}
