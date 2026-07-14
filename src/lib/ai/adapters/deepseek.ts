import { OpenAICompatibleAdapter } from "./openai-compatible";

export class DeepSeekAdapter extends OpenAICompatibleAdapter {
  constructor(apiKey: string) {
    super("deepseek", "https://api.deepseek.com/v1", apiKey, {
      chat: true,
      streaming: true,
      vision: false,
      embeddings: false,
      jsonMode: true,
    });
  }
}
