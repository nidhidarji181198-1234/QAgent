import { NextRequest } from "next/server";
import { QAModule } from "@prisma/client";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { ASSISTANT_SYSTEM_PROMPT } from "@/lib/ai/prompts/assistant";
import type { ChatMessage } from "@/lib/ai/types";

export async function POST(req: NextRequest) {
  const { messages } = (await req.json()) as { messages: ChatMessage[] };

  let orgId: string;
  try {
    orgId = await getCurrentOrgId();
  } catch {
    return new Response("Not authenticated.", { status: 401 });
  }

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, module: QAModule.ASSISTANT });
  } catch (err) {
    return new Response((err as Error).message, { status: 400 });
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.ASSISTANT, ASSISTANT_SYSTEM_PROMPT);
  const messagesWithSystem: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...messages];

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of resolved.adapter.stream({
          model: resolved.model,
          messages: messagesWithSystem,
          temperature: resolved.temperature,
          maxTokens: resolved.maxTokens,
        })) {
          if (chunk.delta) controller.enqueue(encoder.encode(chunk.delta));
        }
      } catch (err) {
        controller.enqueue(encoder.encode(`\n\n[Error: ${(err as Error).message}]`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
