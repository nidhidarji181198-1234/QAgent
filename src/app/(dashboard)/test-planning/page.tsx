import { listTestPlans } from "./actions";
import { TestPlanningClient } from "./test-planning-client";

export default async function TestPlanningPage() {
  const plans = await listTestPlans();
  return <TestPlanningClient initialPlans={plans} />;
}
