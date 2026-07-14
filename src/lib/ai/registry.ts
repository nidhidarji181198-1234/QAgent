import type { AIProviderAdapter, AIProviderId } from "./types";
import { OpenAIAdapter } from "./adapters/openai";
import { AnthropicAdapter } from "./adapters/anthropic";
import { GeminiAdapter } from "./adapters/gemini";
import { GrokAdapter } from "./adapters/grok";
import { DeepSeekAdapter } from "./adapters/deepseek";
import { MistralAdapter } from "./adapters/mistral";
import { OpenRouterAdapter } from "./adapters/openrouter";
import { OllamaAdapter } from "./adapters/ollama";
import { LMStudioAdapter } from "./adapters/lmstudio";

export interface ProviderConnection {
  provider: AIProviderId;
  apiKey?: string;
  baseUrl?: string;
}

/**
 * Single point where a provider id + decrypted credentials becomes a live
 * adapter. Adding a 10th provider means adding one case here and one
 * adapter file — nothing else in the app changes.
 */
export function createAdapter(connection: ProviderConnection): AIProviderAdapter {
  switch (connection.provider) {
    case "openai":
      if (!connection.apiKey) throw new Error("openai: apiKey is required");
      return new OpenAIAdapter(connection.apiKey);
    case "anthropic":
      if (!connection.apiKey) throw new Error("anthropic: apiKey is required");
      return new AnthropicAdapter(connection.apiKey, connection.baseUrl);
    case "gemini":
      if (!connection.apiKey) throw new Error("gemini: apiKey is required");
      return new GeminiAdapter(connection.apiKey, connection.baseUrl);
    case "grok":
      if (!connection.apiKey) throw new Error("grok: apiKey is required");
      return new GrokAdapter(connection.apiKey);
    case "deepseek":
      if (!connection.apiKey) throw new Error("deepseek: apiKey is required");
      return new DeepSeekAdapter(connection.apiKey);
    case "mistral":
      if (!connection.apiKey) throw new Error("mistral: apiKey is required");
      return new MistralAdapter(connection.apiKey);
    case "openrouter":
      if (!connection.apiKey) throw new Error("openrouter: apiKey is required");
      return new OpenRouterAdapter(connection.apiKey);
    case "ollama":
      return new OllamaAdapter(connection.baseUrl);
    case "lmstudio":
      return new LMStudioAdapter(connection.baseUrl);
    default: {
      const exhaustive: never = connection.provider;
      throw new Error(`Unknown AI provider: ${exhaustive}`);
    }
  }
}

export const PROVIDER_LABELS: Record<AIProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Claude (Anthropic)",
  gemini: "Google Gemini",
  grok: "Grok (xAI)",
  deepseek: "DeepSeek",
  mistral: "Mistral",
  openrouter: "OpenRouter",
  ollama: "Ollama (local)",
  lmstudio: "LM Studio (local)",
};

export const LOCAL_PROVIDERS: AIProviderId[] = ["ollama", "lmstudio"];
