import type {
  AICapabilities,
  AIProviderAdapter,
  ChatMessage,
  EmbeddingParams,
  EmbeddingResult,
  GenerateParams,
  GenerateResult,
  ModelInfo,
  StreamChunk,
} from "../types";

const ANTHROPIC_VERSION = "2023-06-01";

/** Claude's Messages API — distinct wire format from the OpenAI family, so it gets its own adapter rather than reusing OpenAICompatibleAdapter. */
export class AnthropicAdapter implements AIProviderAdapter {
  readonly id = "anthropic" as const;
  readonly capabilities: AICapabilities = {
    chat: true,
    streaming: true,
    vision: true,
    embeddings: false,
    jsonMode: false,
  };

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = "https://api.anthropic.com/v1",
  ) {}

  private headers() {
    return {
      "Content-Type": "application/json",
      "x-api-key": this.apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
    };
  }

  /**
   * A bare HTTP status code doesn't tell a user whether their key is wrong, they're
   * rate-limited, or Anthropic is down. Error responses are shaped
   * `{ type: "error", error: { type, message } }` — surface that message when present.
   */
  private async extractErrorMessage(res: Response): Promise<string> {
    try {
      const body = await res.clone().json();
      if (typeof body?.error?.message === "string" && body.error.message) return body.error.message;
    } catch {
      // not JSON — fall through to plain text
    }
    try {
      const text = (await res.text()).trim();
      if (text) return text.slice(0, 500);
    } catch {
      // body already consumed/unreadable — fall back to status only
    }
    return `HTTP ${res.status}`;
  }

  private splitSystem(messages: ChatMessage[]) {
    const system = messages.find((m) => m.role === "system")?.content;
    const rest = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role,
        content: m.images?.length
          ? [
              { type: "text", text: m.content },
              ...m.images.map((url) => {
                // Anthropic's "url" source type expects a real http(s) URL, not a data URI —
                // data URIs must be sent as base64 source instead.
                const match = url.match(/^data:([^;]+);base64,(.+)$/);
                return match
                  ? { type: "image", source: { type: "base64", media_type: match[1], data: match[2] } }
                  : { type: "image", source: { type: "url", url } };
              }),
            ]
          : m.content,
      }));
    return { system, rest };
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
    if (!res.ok) throw new Error(`anthropic: failed to list models — ${await this.extractErrorMessage(res)}`);
    const json = await res.json();
    return (json.data ?? []).map((m: { id: string; display_name?: string }) => ({
      id: m.id,
      label: m.display_name ?? m.id,
    }));
  }

  async chat(params: GenerateParams): Promise<GenerateResult> {
    const { system, rest } = this.splitSystem(params.messages);
    const res = await fetch(`${this.baseUrl}/messages`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: params.model,
        system,
        messages: rest,
        temperature: params.temperature ?? 0.3,
        max_tokens: params.maxTokens ?? 4096,
      }),
    });
    if (!res.ok) throw new Error(`anthropic: chat request failed — ${await this.extractErrorMessage(res)}`);
    const json = await res.json();
    return {
      content: json.content?.[0]?.text ?? "",
      raw: json,
      usage: {
        promptTokens: json.usage?.input_tokens,
        completionTokens: json.usage?.output_tokens,
        totalTokens:
          (json.usage?.input_tokens ?? 0) + (json.usage?.output_tokens ?? 0),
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
    const { system, rest } = this.splitSystem(params.messages);
    const res = await fetch(`${this.baseUrl}/messages`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: params.model,
        system,
        messages: rest,
        temperature: params.temperature ?? 0.3,
        max_tokens: params.maxTokens ?? 4096,
        stream: true,
      }),
    });
    if (!res.ok || !res.body) {
      throw new Error(`anthropic: stream request failed — ${await this.extractErrorMessage(res)}`);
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
        try {
          const json = JSON.parse(payload);
          if (json.type === "content_block_delta" && json.delta?.text) {
            yield { delta: json.delta.text, done: false };
          }
          if (json.type === "message_stop") {
            yield { delta: "", done: true };
            return;
          }
        } catch {
          // ignore malformed keep-alive chunks
        }
      }
    }
    yield { delta: "", done: true };
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature required by AIProviderAdapter
  embeddings(params: EmbeddingParams): Promise<EmbeddingResult> {
    throw new Error("anthropic: embeddings not supported");
  }
}
