import type {
  AICapabilities,
  AIProviderAdapter,
  AIProviderId,
  ChatMessage,
  EmbeddingParams,
  EmbeddingResult,
  GenerateParams,
  GenerateResult,
  ModelInfo,
  StreamChunk,
} from "../types";

/**
 * Base adapter for every provider that speaks the OpenAI Chat Completions
 * wire format: OpenAI itself, Grok, DeepSeek, Mistral, OpenRouter, Ollama,
 * and LM Studio all qualify. Concrete adapters only supply baseUrl,
 * default headers, and capability flags — this class does the HTTP work
 * once so it isn't duplicated seven times.
 */
export class OpenAICompatibleAdapter implements AIProviderAdapter {
  constructor(
    public readonly id: AIProviderId,
    protected readonly baseUrl: string,
    protected readonly apiKey: string | undefined,
    public readonly capabilities: AICapabilities,
    protected readonly extraHeaders: Record<string, string> = {},
  ) {}

  protected headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      ...this.extraHeaders,
    };
  }

  protected toOpenAIMessages(messages: ChatMessage[]) {
    return messages.map((m) => {
      if (m.images?.length) {
        return {
          role: m.role,
          content: [
            { type: "text", text: m.content },
            ...m.images.map((url) => ({
              type: "image_url",
              image_url: { url },
            })),
          ],
        };
      }
      return { role: m.role, content: m.content };
    });
  }

  async validateApiKey(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/models`, {
        headers: this.headers(),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    const res = await fetch(`${this.baseUrl}/models`, {
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new Error(`${this.id}: failed to list models (${res.status})`);
    }
    const json = await res.json();
    const data: Array<{ id: string; context_window?: number }> =
      json.data ?? [];
    return data.map((m) => ({ id: m.id, label: m.id }));
  }

  async chat(params: GenerateParams): Promise<GenerateResult> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: params.model,
        messages: this.toOpenAIMessages(params.messages),
        temperature: params.temperature ?? 0.3,
        max_tokens: params.maxTokens ?? 4096,
        ...(params.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    if (!res.ok) {
      throw new Error(`${this.id}: chat request failed (${res.status})`);
    }
    const json = await res.json();
    return {
      content: json.choices?.[0]?.message?.content ?? "",
      raw: json,
      usage: {
        promptTokens: json.usage?.prompt_tokens,
        completionTokens: json.usage?.completion_tokens,
        totalTokens: json.usage?.total_tokens,
      },
    };
  }

  generate(params: GenerateParams): Promise<GenerateResult> {
    return this.chat(params);
  }

  vision(params: GenerateParams): Promise<GenerateResult> {
    return this.chat(params);
  }

  async *stream(params: GenerateParams): AsyncGenerator<StreamChunk> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: params.model,
        messages: this.toOpenAIMessages(params.messages),
        temperature: params.temperature ?? 0.3,
        max_tokens: params.maxTokens ?? 4096,
        stream: true,
      }),
    });
    if (!res.ok || !res.body) {
      throw new Error(`${this.id}: stream request failed (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") {
          yield { delta: "", done: true };
          return;
        }
        try {
          const json = JSON.parse(payload);
          const delta = json.choices?.[0]?.delta?.content ?? "";
          if (delta) yield { delta, done: false };
        } catch {
          // ignore malformed keep-alive chunks
        }
      }
    }
    yield { delta: "", done: true };
  }

  async embeddings(params: EmbeddingParams): Promise<EmbeddingResult> {
    if (!this.capabilities.embeddings) {
      throw new Error(`${this.id}: embeddings not supported`);
    }
    const res = await fetch(`${this.baseUrl}/embeddings`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ model: params.model, input: params.input }),
    });
    if (!res.ok) {
      throw new Error(`${this.id}: embeddings request failed (${res.status})`);
    }
    const json = await res.json();
    return {
      embeddings: json.data.map((d: { embedding: number[] }) => d.embedding),
    };
  }
}
