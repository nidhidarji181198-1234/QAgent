import {
  listRuns,
  listTestCasesForSelect,
  listAutomationScriptsForCi,
  getExecutionApiKeyStatus,
} from "./actions";
import { ExecutionClient } from "./execution-client";

export default async function ExecutionPage() {
  const [testCaseOptions, runs, scriptOptions, apiKeyStatus] = await Promise.all([
    listTestCasesForSelect(),
    listRuns(),
    listAutomationScriptsForCi(),
    getExecutionApiKeyStatus(),
  ]);

  return (
    <ExecutionClient
      testCaseOptions={testCaseOptions}
      scriptOptions={scriptOptions}
      apiKeyExists={apiKeyStatus.exists}
      apiKeyCreatedAt={apiKeyStatus.createdAt}
      initialRuns={runs}
    />
  );
}
