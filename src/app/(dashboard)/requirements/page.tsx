import { listRequirements } from "./actions";
import { RequirementsClient } from "./requirements-client";

export default async function RequirementsPage() {
  const requirements = await listRequirements();
  return <RequirementsClient initialRequirements={requirements} />;
}
