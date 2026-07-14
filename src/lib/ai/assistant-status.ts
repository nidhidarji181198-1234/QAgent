"use server";

import { QAModule } from "@prisma/client";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { PROVIDER_LABELS } from "@/lib/ai/registry";

export async function getAssistantStatus(): Promise<
  { connected: true; providerLabel: string; model: string } | { connected: false }
> {
  try {
    const orgId = await getCurrentOrgId();
    const resolved = await resolveModuleAI({ orgId, module: QAModule.ASSISTANT });
    return {
      connected: true,
      providerLabel: PROVIDER_LABELS[resolved.adapter.id],
      model: resolved.model,
    };
  } catch {
    return { connected: false };
  }
}
