import { listTemplates } from "./actions";
import { TemplatesClient } from "./templates-client";

export default async function TemplatesPage() {
  const templates = await listTemplates();
  return <TemplatesClient initialTemplates={templates} />;
}
