import { listTickets } from "./actions";
import { listIntegrations } from "@/app/(dashboard)/settings/integrations/actions";
import { TicketsClient } from "./tickets-client";

export default async function TicketsPage() {
  const [tickets, integrations] = await Promise.all([listTickets(), listIntegrations()]);
  const jiraConnected = integrations.some((i) => i.type === "JIRA");
  return <TicketsClient initialTickets={tickets} jiraConnected={jiraConnected} />;
}
