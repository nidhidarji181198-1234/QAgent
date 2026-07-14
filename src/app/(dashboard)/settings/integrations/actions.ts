"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { IntegrationType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { encryptApiKey, decryptApiKey } from "@/lib/crypto/encryption";
import { validateJiraCredentials } from "@/lib/integrations/jira";

export async function listIntegrations() {
  const orgId = await getCurrentOrgId();
  return prisma.integration.findMany({
    where: { orgId },
    select: {
      id: true,
      type: true,
      baseUrl: true,
      email: true,
      defaultProjectKey: true,
      lastValidatedAt: true,
    },
  });
}

const connectJiraSchema = z.object({
  baseUrl: z
    .string()
    .min(1, "Site URL is required")
    .regex(/^https:\/\/[a-zA-Z0-9-]+\.atlassian\.net\/?$/, "Should look like https://yoursite.atlassian.net"),
  email: z.string().email("Enter the email tied to your Atlassian account"),
  apiToken: z.string().min(10, "That doesn't look like a valid API token"),
  defaultProjectKey: z
    .string()
    .min(1, "Project key is required")
    .max(10)
    .regex(/^[A-Za-z0-9]+$/, "Project key should be letters/numbers only, e.g. QA"),
});

export async function connectJira(_prevState: string | undefined, formData: FormData) {
  const parsed = connectJiraSchema.safeParse({
    baseUrl: formData.get("baseUrl"),
    email: formData.get("email"),
    apiToken: formData.get("apiToken"),
    defaultProjectKey: formData.get("defaultProjectKey"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const { baseUrl, email, apiToken, defaultProjectKey } = parsed.data;

  const valid = await validateJiraCredentials({ baseUrl, email, apiToken });
  if (!valid) {
    return "Couldn't authenticate with Jira. Double-check your site URL, email, and API token.";
  }

  const orgId = await getCurrentOrgId();
  await prisma.integration.upsert({
    where: { orgId_type: { orgId, type: IntegrationType.JIRA } },
    update: {
      baseUrl,
      email,
      apiTokenEncrypted: encryptApiKey(apiToken),
      defaultProjectKey: defaultProjectKey.toUpperCase(),
      isActive: true,
      lastValidatedAt: new Date(),
    },
    create: {
      orgId,
      type: IntegrationType.JIRA,
      baseUrl,
      email,
      apiTokenEncrypted: encryptApiKey(apiToken),
      defaultProjectKey: defaultProjectKey.toUpperCase(),
      lastValidatedAt: new Date(),
    },
  });

  revalidatePath("/settings/integrations");
  return "OK";
}

export async function disconnectIntegration(type: IntegrationType) {
  const orgId = await getCurrentOrgId();
  await prisma.integration.deleteMany({ where: { orgId, type } });
  revalidatePath("/settings/integrations");
}

export async function getJiraCredentials(orgId: string) {
  const integration = await prisma.integration.findUnique({
    where: { orgId_type: { orgId, type: IntegrationType.JIRA } },
  });
  if (!integration) return null;
  return {
    baseUrl: integration.baseUrl,
    email: integration.email!,
    apiToken: decryptApiKey(integration.apiTokenEncrypted),
    defaultProjectKey: integration.defaultProjectKey,
  };
}
