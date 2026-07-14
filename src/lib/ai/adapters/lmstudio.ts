import { OpenAICompatibleAdapter } from "./openai-compatible";

/** LM Studio's local server speaks the OpenAI wire format under /v1. */
export class LMStudioAdapter extends OpenAICompatibleAdapter {
  constructor(baseUrl = "http://localhost:1234/v1") {
    super("lmstudio", baseUrl, undefined, {
      chat: true,
      streaming: true,
      vision: false,
      embeddings: true,
      jsonMode: false,
    });
  }
}
