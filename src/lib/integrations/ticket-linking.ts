import { TicketSource } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getJiraCredentials } from "@/app/(dashboard)/settings/integrations/actions";
import { fetchJiraIssue, type JiraIssueDetails } from "@/lib/integrations/jira";

/**
 * Every feature that references "a Jira ticket by key" (Test Case Studio's
 * fetch-from-Jira, Bug Intelligence's link-to-ticket) needs the same local
 * Ticket row to exist so the rest of the app can relate test cases/bugs to
 * it normally. This finds one if it already exists (e.g. already analyzed
 * in Ticket Intelligence) or creates a lightweight one from live Jira data.
 */
export async function findOrCreateJiraTicketRecord(params: {
  orgId: string;
  projectId: string;
  ticketKey: string;
}): Promise<{ id: string; externalId: string; title: string; issue: JiraIssueDetails }> {
  const creds = await getJiraCredentials(params.orgId);
  if (!creds) throw new Error("Connect Jira in Settings → Integrations first.");

  const issue = await fetchJiraIssue(creds, params.ticketKey);

  const existing = await prisma.ticket.findFirst({
    where: { projectId: params.projectId, source: TicketSource.JIRA, externalId: issue.key },
  });
  if (existing) {
    return { id: existing.id, externalId: issue.key, title: existing.title, issue };
  }

  const created = await prisma.ticket.create({
    data: {
      projectId: params.projectId,
      source: TicketSource.JIRA,
      externalId: issue.key,
      title: `[${issue.key}] ${issue.summary}`,
      description: issue.description,
    },
  });

  return { id: created.id, externalId: issue.key, title: created.title, issue };
}
