import { listTestDataSets } from "./actions";
import { TestDataClient } from "./test-data-client";

export default async function TestDataPage() {
  const sets = await listTestDataSets();
  return <TestDataClient initialSets={sets} />;
}
