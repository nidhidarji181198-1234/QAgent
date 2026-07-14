"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AIProviderType, QAModule } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { encryptApiKey } from "@/lib/crypto/encryption";
import { createAdapter, LOCAL_PROVIDERS } from "@/lib/ai/registry";
import { decryptApiKey } from "@/lib/crypto/encryption";
import type { AIProviderId, ModelInfo } from "@/lib/ai/types";

const addProviderSchema = z.object({
  provider: z.nativeEnum(AIProviderType),
  label: z.string().min(1).max(100),
  apiKey: z.string().optional(),
  baseUrl: z.string().optional(),
});

export async function listProviders() {
  const orgId = await getCurrentOrgId();
  const providers = await prisma.aIProviderConfig.findMany({
    where: { orgId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      provider: true,
      label: true,
      baseUrl: true,
      isActive: true,
      lastValidatedAt: true,
      defaultModel: true,
    },
  });
  return providers;
}

export async function addProvider(_prevState: string | undefined, formData: FormData) {
  const parsed = addProviderSchema.safeParse({
    provider: formData.get("provider"),
    label: formData.get("label"),
    apiKey: formData.get("apiKey") || undefined,
    baseUrl: formData.get("baseUrl") || undefined,
  });

  if (!parsed.success) {
    return parsed.error.issues[0]?.message ?? "Invalid input.";
  }

  const { provider, label, apiKey, baseUrl } = parsed.data;
  const providerId = provider.toLowerCase() as AIProviderId;
  const isLocal = LOCAL_PROVIDERS.includes(providerId);

  if (!isLocal && !apiKey) {
    return "An API key is required for this provider.";
  }

  let validated = false;
  try {
    const adapter = createAdapter({ provider: providerId, apiKey, baseUrl });
    validated = await adapter.validateApiKey();
  } catch {
    validated = false;
  }

  if (!validated) {
    return isLocal
      ? "Could not reach that server URL. Check it's running and accessible."
      : "That API key could not be validated. Double-check it and try again.";
  }

  const orgId = await getCurrentOrgId();
  await prisma.aIProviderConfig.create({
    data: {
      orgId,
      provider,
      label,
      apiKeyEncrypted: apiKey ? encryptApiKey(apiKey) : null,
      baseUrl: baseUrl || null,
      isActive: true,
      lastValidatedAt: new Date(),
    },
  });

  revalidatePath("/settings/ai-providers");
  return "OK";
}

export async function listProviderModels(providerConfigId: string): Promise<ModelInfo[]> {
  const orgId = await getCurrentOrgId();
  const config = await prisma.aIProviderConfig.findFirst({ where: { id: providerConfigId, orgId } });
  if (!config) return [];

  try {
    const adapter = createAdapter({
      provider: config.provider.toLowerCase() as AIProviderId,
      apiKey: config.apiKeyEncrypted ? decryptApiKey(config.apiKeyEncrypted) : undefined,
      baseUrl: config.baseUrl ?? undefined,
    });
    return await adapter.listModels();
  } catch {
    return [];
  }
}

export async function removeProvider(id: string) {
  const orgId = await getCurrentOrgId();
  await prisma.aIProviderConfig.deleteMany({ where: { id, orgId } });
  revalidatePath("/settings/ai-providers");
}

export async function listAssignments() {
  const orgId = await getCurrentOrgId();
  const assignments = await prisma.moduleAIAssignment.findMany({
    where: { projectId: null, providerConfig: { orgId } },
  });
  return assignments;
}

const saveAssignmentsSchema = z.record(
  z.string(),
  z.object({ providerConfigId: z.string(), model: z.string() }),
);

export async function saveAssignments(_prevState: string | undefined, formData: FormData) {
  const orgId = await getCurrentOrgId();
  const raw = formData.get("assignments");
  if (typeof raw !== "string") return "Nothing to save.";

  let payload: Record<string, { providerConfigId: string; model: string }>;
  try {
    payload = saveAssignmentsSchema.parse(JSON.parse(raw));
  } catch {
    return "Invalid assignment payload.";
  }

  const validProviderIds = new Set(
    (await prisma.aIProviderConfig.findMany({ where: { orgId }, select: { id: true } })).map(
      (p) => p.id,
    ),
  );

  for (const [moduleKey, value] of Object.entries(payload)) {
    if (!value.providerConfigId || !validProviderIds.has(value.providerConfigId)) continue;
    if (!value.model.trim()) return "Pick a model for every module you're assigning a provider to.";

    const qaModule = moduleKey as QAModule;
    const existing = await prisma.moduleAIAssignment.findFirst({
      where: { projectId: null, module: qaModule, providerConfig: { orgId } },
    });

    if (existing) {
      await prisma.moduleAIAssignment.update({
        where: { id: existing.id },
        data: { providerConfigId: value.providerConfigId, model: value.model },
      });
    } else {
      await prisma.moduleAIAssignment.create({
        data: {
          projectId: null,
          module: qaModule,
          providerConfigId: value.providerConfigId,
          model: value.model,
        },
      });
    }
  }

  revalidatePath("/settings/ai-providers");
  return "saved";
}
