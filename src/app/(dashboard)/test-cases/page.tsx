import { listTestCases } from "./actions";
import { TestCasesClient } from "./test-cases-client";

export default async function TestCasesPage() {
  const testCases = await listTestCases();
  return <TestCasesClient initialTestCases={testCases} />;
}
