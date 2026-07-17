import { NextRequest } from "next/server";
import { QAModule } from "@prisma/client";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { resolveProviderById } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { PLAYGROUND_SYSTEM_PROMPT } from "@/lib/ai/prompts/playground";
import type { ChatMessage } from "@/lib/ai/types";

export async function POST(req: NextRequest) {
  const { providerConfigId, model, messages } = (await req.json()) as {
    providerConfigId: string;
    model: string;
    messages: ChatMessage[];
  };

  let orgId: string;
  try {
    orgId = await getCurrentOrgId();
  } catch {
    return new Response("Not authenticated.", { status: 401 });
  }

  if (!providerConfigId || !model) {
    return new Response("Pick a provider and model first.", { status: 400 });
  }

  let adapter;
  try {
    adapter = await resolveProviderById({ orgId, providerConfigId });
  } catch (err) {
    return new Response((err as Error).message, { status: 400 });
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.PLAYGROUND, PLAYGROUND_SYSTEM_PROMPT);
  const messagesWithSystem: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...messages];

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of adapter.stream({
          model,
          messages: messagesWithSystem,
          temperature: 0.5,
          maxTokens: 4096,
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

  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
