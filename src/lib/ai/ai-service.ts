import { prisma } from "@/lib/db/prisma";
import { decryptApiKey } from "@/lib/crypto/encryption";
import { createAdapter } from "./registry";
import type {
  AIProviderAdapter,
  AIProviderId,
  GenerateParams,
  GenerateResult,
  StreamChunk,
} from "./types";
import type { QAModule } from "@prisma/client";

export interface ResolvedModuleAI {
  adapter: AIProviderAdapter;
  model: string;
  temperature: number;
  maxTokens: number;
  jsonMode: boolean;
}

/**
 * The one function every QA module calls. It resolves which AI provider
 * and model an org/project has assigned to a given module (e.g.
 * Requirement Analysis -> Claude, Automation -> GPT), decrypts that
 * provider's key, and returns a ready-to-use adapter. Callers never touch
 * a provider SDK or a decrypted key directly.
 */
export async function resolveModuleAI(params: {
  orgId: string;
  projectId?: string;
  module: QAModule;
}): Promise<ResolvedModuleAI> {
  const assignment = await prisma.moduleAIAssignment.findFirst({
    where: {
      module: params.module,
      providerConfig: { orgId: params.orgId },
      OR: [{ projectId: params.projectId ?? undefined }, { projectId: null }],
    },
    orderBy: { projectId: "desc" }, // prefer project-level override over org default
    include: { providerConfig: true },
  });

  if (!assignment) {
    throw new Error(
      `No AI provider is assigned to the "${params.module}" module yet. Configure one in Settings → AI Providers.`,
    );
  }

  const { providerConfig } = assignment;
  const adapter = createAdapter({
    provider: providerConfig.provider.toLowerCase() as AIProviderId,
    apiKey: providerConfig.apiKeyEncrypted
      ? decryptApiKey(providerConfig.apiKeyEncrypted)
      : undefined,
    baseUrl: providerConfig.baseUrl ?? undefined,
  });

  return {
    adapter,
    model: assignment.model,
    temperature: assignment.temperature,
    maxTokens: assignment.maxTokens,
    jsonMode: assignment.jsonMode,
  };
}

/**
 * Resolves a specific connected provider directly by id, scoped to an org.
 * Used by surfaces like the AI Playground where the user picks a provider
 * ad hoc rather than going through a module assignment.
 */
export async function resolveProviderById(params: {
  orgId: string;
  providerConfigId: string;
}): Promise<AIProviderAdapter> {
  const providerConfig = await prisma.aIProviderConfig.findFirst({
    where: { id: params.providerConfigId, orgId: params.orgId },
  });

  if (!providerConfig) {
    throw new Error("That provider is no longer connected.");
  }

  return createAdapter({
    provider: providerConfig.provider.toLowerCase() as AIProviderId,
    apiKey: providerConfig.apiKeyEncrypted ? decryptApiKey(providerConfig.apiKeyEncrypted) : undefined,
    baseUrl: providerConfig.baseUrl ?? undefined,
  });
}

export async function runModuleGeneration(
  params: {
    orgId: string;
    projectId?: string;
    module: QAModule;
  },
  messages: GenerateParams["messages"],
): Promise<GenerateResult> {
  const resolved = await resolveModuleAI(params);
  return resolved.adapter.generate({
    model: resolved.model,
    messages,
    temperature: resolved.temperature,
    maxTokens: resolved.maxTokens,
    jsonMode: resolved.jsonMode,
  });
}

export async function* streamModuleGeneration(
  params: {
    orgId: string;
    projectId?: string;
    module: QAModule;
  },
  messages: GenerateParams["messages"],
): AsyncGenerator<StreamChunk> {
  const resolved = await resolveModuleAI(params);
  yield* resolved.adapter.stream({
    model: resolved.model,
    messages,
    temperature: resolved.temperature,
    maxTokens: resolved.maxTokens,
  });
}
