import { OpenAICompatibleAdapter } from "./openai-compatible";

export class MistralAdapter extends OpenAICompatibleAdapter {
  constructor(apiKey: string) {
    super("mistral", "https://api.mistral.ai/v1", apiKey, {
      chat: true,
      streaming: true,
      vision: false,
      embeddings: true,
      jsonMode: true,
    });
  }
}
