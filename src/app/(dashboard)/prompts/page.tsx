import { listPrompts } from "./actions";
import { PromptsClient } from "./prompts-client";

export default async function PromptsPage() {
  const prompts = await listPrompts();
  return <PromptsClient initialPrompts={prompts} />;
}
