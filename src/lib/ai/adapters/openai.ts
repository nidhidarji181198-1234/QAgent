import { OpenAICompatibleAdapter } from "./openai-compatible";

export class OpenAIAdapter extends OpenAICompatibleAdapter {
  constructor(apiKey: string) {
    super("openai", "https://api.openai.com/v1", apiKey, {
      chat: true,
      streaming: true,
      vision: true,
      embeddings: true,
      jsonMode: true,
    });
  }
}
