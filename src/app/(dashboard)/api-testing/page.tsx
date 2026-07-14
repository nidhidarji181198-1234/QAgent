import { listApiTestCases } from "./actions";
import { ApiTestingClient } from "./api-testing-client";

export default async function ApiTestingPage() {
  const testCases = await listApiTestCases();
  return <ApiTestingClient initialTestCases={testCases} />;
}
