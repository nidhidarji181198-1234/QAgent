import { listBugs } from "./actions";
import { listIntegrations } from "@/app/(dashboard)/settings/integrations/actions";
import { BugsClient } from "./bugs-client";

export default async function BugsPage() {
  const [bugs, integrations] = await Promise.all([listBugs(), listIntegrations()]);
  const jiraConnected = integrations.some((i) => i.type === "JIRA");
  const githubConnected = integrations.some((i) => i.type === "GITHUB");
  const azureConnected = integrations.some((i) => i.type === "AZURE");
  const zohoConnected = integrations.some((i) => i.type === "ZOHO");
  return (
    <BugsClient
      initialBugs={bugs}
      jiraConnected={jiraConnected}
      githubConnected={githubConnected}
      azureConnected={azureConnected}
      zohoConnected={zohoConnected}
    />
  );
}
