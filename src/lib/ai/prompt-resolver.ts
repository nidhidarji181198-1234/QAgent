import { prisma } from "@/lib/db/prisma";
import type { QAModule } from "@prisma/client";

/**
 * Every module ships a working built-in prompt, but a user can override it
 * per module from Prompt Library — one prompt per module can be marked
 * active (Prompt.isDefault) at a time. This is the single place generation
 * actions go to resolve "which system prompt actually runs."
 */
export async function getEffectiveSystemPrompt(
  orgId: string,
  module: QAModule,
  builtIn: string,
): Promise<string> {
  const active = await prisma.prompt.findFirst({
    where: { orgId, module, isDefault: true },
    select: { content: true },
  });
  return active?.content ?? builtIn;
}
