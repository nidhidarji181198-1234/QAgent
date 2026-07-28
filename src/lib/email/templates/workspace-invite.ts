import { baseEmailLayout } from "./base";

export function workspaceInviteTemplate(params: { orgName: string; inviterName: string | null; acceptUrl: string }) {
  const inviter = params.inviterName ?? "A teammate";

  return {
    subject: `${inviter} invited you to join ${params.orgName} on QAgent`,
    html: baseEmailLayout({
      title: `Join ${params.orgName} on QAgent`,
      bodyHtml: `<p>${inviter} invited you to join <strong>${params.orgName}</strong> on QAgent. This invite expires in 7 days.</p>`,
      ctaLabel: "Accept Invite",
      ctaUrl: params.acceptUrl,
    }),
  };
}
