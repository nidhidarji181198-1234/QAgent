import { OpenAICompatibleAdapter } from "./openai-compatible";

/** Ollama exposes an OpenAI-compatible surface under /v1 as of recent releases. */
export class OllamaAdapter extends OpenAICompatibleAdapter {
  constructor(baseUrl = "http://localhost:11434/v1") {
    super("ollama", baseUrl, undefined, {
      chat: true,
      streaming: true,
      vision: true,
      embeddings: true,
      jsonMode: false,
    });
  }
}
