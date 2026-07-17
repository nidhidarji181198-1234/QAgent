import { listTestCases } from "./actions";
import { listIntegrations } from "@/app/(dashboard)/settings/integrations/actions";
import { TestCasesClient } from "./test-cases-client";

export default async function TestCasesPage() {
  const [testCases, integrations] = await Promise.all([listTestCases(), listIntegrations()]);
  const jiraConnected = integrations.some((i) => i.type === "JIRA");
  return <TestCasesClient initialTestCases={testCases} jiraConnected={jiraConnected} />;
}
