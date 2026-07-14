import { listProviders } from "@/app/(dashboard)/settings/ai-providers/actions";
import { PlaygroundClient } from "./playground-client";

export default async function PlaygroundPage() {
  const providers = await listProviders();
  return <PlaygroundClient providers={providers} />;
}
