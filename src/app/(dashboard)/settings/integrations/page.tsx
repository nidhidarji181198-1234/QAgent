import { listIntegrations } from "./actions";
import { IntegrationsClient } from "./integrations-client";

export default async function IntegrationsPage() {
  const integrations = await listIntegrations();
  return <IntegrationsClient integrations={integrations} />;
}
