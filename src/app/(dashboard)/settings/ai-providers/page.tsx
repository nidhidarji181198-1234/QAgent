import { listAssignments, listProviders } from "./actions";
import { AIProvidersClient } from "./ai-providers-client";

export default async function AIProvidersPage() {
  const [providers, assignments] = await Promise.all([listProviders(), listAssignments()]);

  return (
    <AIProvidersClient
      initialProviders={providers}
      initialAssignments={assignments.map((a) => ({
        module: a.module,
        providerConfigId: a.providerConfigId,
        model: a.model,
      }))}
    />
  );
}
