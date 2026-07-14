import { OpenAICompatibleAdapter } from "./openai-compatible";

export class OpenRouterAdapter extends OpenAICompatibleAdapter {
  constructor(apiKey: string) {
    super(
      "openrouter",
      "https://openrouter.ai/api/v1",
      apiKey,
      {
        chat: true,
        streaming: true,
        vision: true,
        embeddings: false,
        jsonMode: true,
      },
      {
        "HTTP-Referer": "https://ai-qa-os.app",
        "X-Title": "AI QA OS",
      },
    );
  }
}
