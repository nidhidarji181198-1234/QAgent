export type AIProviderId =
  | "openai"
  | "anthropic"
  | "gemini"
  | "grok"
  | "deepseek"
  | "mistral"
  | "openrouter"
  | "ollama"
  | "lmstudio";

export interface AICapabilities {
  chat: boolean;
  streaming: boolean;
  vision: boolean;
  embeddings: boolean;
  jsonMode: boolean;
}

export interface ModelInfo {
  id: string;
  label: string;
  contextWindow?: number;
  supportsVision?: boolean;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
  /** Data URIs or remote URLs for vision-capable models. */
  images?: string[];
}

export interface GenerateParams {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface GenerateResult {
  content: string;
  raw?: unknown;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface StreamChunk {
  delta: string;
  done: boolean;
}

export interface EmbeddingParams {
  model: string;
  input: string | string[];
}

export interface EmbeddingResult {
  embeddings: number[][];
}

export interface ProviderConnectionConfig {
  apiKey?: string;
  baseUrl?: string;
}

/**
 * Every AI provider (OpenAI, Claude, Gemini, Grok, DeepSeek, Mistral,
 * OpenRouter, Ollama, LM Studio) implements this single contract.
 * The rest of the application (every QA module) only ever talks to
 * this interface — never to a provider SDK directly.
 */
export interface AIProviderAdapter {
  readonly id: AIProviderId;
  readonly capabilities: AICapabilities;

  validateApiKey(): Promise<boolean>;
  listModels(): Promise<ModelInfo[]>;
  chat(params: GenerateParams): Promise<GenerateResult>;
  stream(params: GenerateParams): AsyncGenerator<StreamChunk>;
  generate(params: GenerateParams): Promise<GenerateResult>;
  embeddings(params: EmbeddingParams): Promise<EmbeddingResult>;
  vision(params: GenerateParams): Promise<GenerateResult>;
}
