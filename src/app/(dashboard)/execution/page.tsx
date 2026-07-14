import { listRuns, listTestCasesForSelect } from "./actions";
import { ExecutionClient } from "./execution-client";

export default async function ExecutionPage() {
  const [testCaseOptions, runs] = await Promise.all([listTestCasesForSelect(), listRuns()]);
  return <ExecutionClient testCaseOptions={testCaseOptions} initialRuns={runs} />;
}
