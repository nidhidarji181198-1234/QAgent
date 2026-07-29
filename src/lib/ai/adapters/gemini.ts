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

/** Google's Generative Language API — its own request/response shape (contents/parts), so it gets its own adapter. */
export class GeminiAdapter implements AIProviderAdapter {
  readonly id = "gemini" as const;
  readonly capabilities: AICapabilities = {
    chat: true,
    streaming: true,
    vision: true,
    embeddings: true,
    jsonMode: true,
  };

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = "https://generativelanguage.googleapis.com/v1beta",
  ) {}

  /**
   * A bare HTTP status code doesn't tell a user whether their key is wrong, they're
   * rate-limited, or Google's API is down. Error responses are shaped
   * `{ error: { code, message, status } }` — surface that message when present.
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

  private toContents(messages: ChatMessage[]) {
    const system = messages.find((m) => m.role === "system")?.content;
    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [
          { text: m.content },
          ...(m.images?.map((url) => {
            // inline_data.data must be the raw base64 payload, not the "data:...;base64," prefix.
            const match = url.match(/^data:([^;]+);base64,(.+)$/);
            return match
              ? { inline_data: { mime_type: match[1], data: match[2] } }
              : { inline_data: { mime_type: "image/png", data: url } };
          }) ?? []),
        ],
      }));
    return { system, contents };
  }

  async validateApiKey(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/models?key=${this.apiKey}`);
      return res.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    const res = await fetch(`${this.baseUrl}/models?key=${this.apiKey}`);
    if (!res.ok) throw new Error(`gemini: failed to list models — ${await this.extractErrorMessage(res)}`);
    const json = await res.json();
    return (json.models ?? []).map((m: { name: string; displayName?: string }) => ({
      id: m.name.replace("models/", ""),
      label: m.displayName ?? m.name,
    }));
  }

  async chat(params: GenerateParams): Promise<GenerateResult> {
    const { system, contents } = this.toContents(params.messages);
    const res = await fetch(
      `${this.baseUrl}/models/${params.model}:generateContent?key=${this.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          generationConfig: {
            temperature: params.temperature ?? 0.3,
            maxOutputTokens: params.maxTokens ?? 4096,
            ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
      },
    );
    if (!res.ok) throw new Error(`gemini: chat request failed — ${await this.extractErrorMessage(res)}`);
    const json = await res.json();
    return {
      content: json.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
      raw: json,
      usage: {
        promptTokens: json.usageMetadata?.promptTokenCount,
        completionTokens: json.usageMetadata?.candidatesTokenCount,
        totalTokens: json.usageMetadata?.totalTokenCount,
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
    const { system, contents } = this.toContents(params.messages);
    const res = await fetch(
      `${this.baseUrl}/models/${params.model}:streamGenerateContent?alt=sse&key=${this.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          generationConfig: {
            temperature: params.temperature ?? 0.3,
            maxOutputTokens: params.maxTokens ?? 4096,
          },
        }),
      },
    );
    if (!res.ok || !res.body) {
      throw new Error(`gemini: stream request failed — ${await this.extractErrorMessage(res)}`);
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
          const delta = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          if (delta) yield { delta, done: false };
        } catch {
          // ignore malformed keep-alive chunks
        }
      }
    }
    yield { delta: "", done: true };
  }

  async embeddings(params: EmbeddingParams): Promise<EmbeddingResult> {
    const inputs = Array.isArray(params.input) ? params.input : [params.input];
    const embeddings: number[][] = [];
    for (const text of inputs) {
      const res = await fetch(
        `${this.baseUrl}/models/${params.model}:embedContent?key=${this.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: { parts: [{ text }] } }),
        },
      );
      if (!res.ok) throw new Error(`gemini: embeddings request failed — ${await this.extractErrorMessage(res)}`);
      const json = await res.json();
      embeddings.push(json.embedding?.values ?? []);
    }
    return { embeddings };
  }
}
