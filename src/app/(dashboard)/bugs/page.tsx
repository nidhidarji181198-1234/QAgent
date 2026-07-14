import { listBugs } from "./actions";
import { listIntegrations } from "@/app/(dashboard)/settings/integrations/actions";
import { BugsClient } from "./bugs-client";

export default async function BugsPage() {
  const [bugs, integrations] = await Promise.all([listBugs(), listIntegrations()]);
  const jiraConnected = integrations.some((i) => i.type === "JIRA");
  return <BugsClient initialBugs={bugs} jiraConnected={jiraConnected} />;
}
