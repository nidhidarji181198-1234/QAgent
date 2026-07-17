"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { LEARNING_SYSTEM_PROMPT, buildLearningPrompt } from "@/lib/ai/prompts/learning";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

const topicSchema = z.object({
  topic: z.string().min(2, "Enter a topic to learn about.").max(200),
});

export async function listLessons() {
  const orgId = await getCurrentOrgId();
  return prisma.lesson.findMany({ where: { orgId }, orderBy: { createdAt: "desc" } });
}

export async function generateLesson(_prevState: string | undefined, formData: FormData) {
  const parsed = topicSchema.safeParse({ topic: formData.get("topic") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, module: QAModule.LEARNING_HUB });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.LEARNING_HUB, LEARNING_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildLearningPrompt(parsed.data.topic) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const lesson = extractJson<{
    title: string;
    summary: string;
    content: string;
    quiz: { question: string; options: string[]; correctIndex: number; explanation: string }[];
  }>(result.content);

  if (!lesson?.content || !lesson.quiz?.length) {
    return "The AI didn't return a parseable lesson. Try again, or try a different model.";
  }

  await prisma.lesson.create({
    data: {
      orgId,
      topic: lesson.title || parsed.data.topic,
      content: lesson.content,
      quiz: lesson.quiz,
    },
  });

  await notify(await getCurrentUserId(), "lesson_generated", `Generated a lesson on "${lesson.title || parsed.data.topic}"`, "/learning");

  revalidatePath("/learning");
  return "OK";
}

export async function deleteLesson(id: string) {
  const orgId = await getCurrentOrgId();
  await prisma.lesson.deleteMany({ where: { id, orgId } });
  revalidatePath("/learning");
}
