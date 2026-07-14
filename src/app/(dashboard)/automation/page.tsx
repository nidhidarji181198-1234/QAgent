import { listAutomationScripts, listTestCasesForSelect } from "./actions";
import { AutomationClient } from "./automation-client";

export default async function AutomationPage() {
  const [testCaseOptions, scripts] = await Promise.all([
    listTestCasesForSelect(),
    listAutomationScripts(),
  ]);

  return <AutomationClient testCaseOptions={testCaseOptions} initialScripts={scripts} />;
}
