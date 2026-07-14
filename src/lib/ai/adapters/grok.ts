import { OpenAICompatibleAdapter } from "./openai-compatible";

export class GrokAdapter extends OpenAICompatibleAdapter {
  constructor(apiKey: string) {
    super("grok", "https://api.x.ai/v1", apiKey, {
      chat: true,
      streaming: true,
      vision: true,
      embeddings: false,
      jsonMode: true,
    });
  }
}
